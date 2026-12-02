# HI-TECH College Public Website — Complete Source Code

> This document exports the actual public-website implementation and its connected website API/CMS source from the supplied HIGHTECH project archive. It preserves the project's React, TypeScript, Vite and Express structure. It does not imply that every proposed website feature is already implemented or production-ready.

## Source summary

- Files included: **53**
- Source lines included: **19,744**
- Public pages: home, about, academics, programme details, admissions, application, campus life, news, resources, contact and governance.
- Website components: navigation, footer, chatbot, cookie consent, portal access, verification/enquiry, hero and course cards.
- Events: event listing/details, registration, confirmation, calendar, graduation and ticket verification.
- Directory: staff profiles, departments, public media resolution and website API integration.
- Backend website API/CMS: public routes, authenticated CMS routes, service, types and seed data.

## File index

- `package.json`
- `server.ts`
- `server/modules/website/public.routes.ts`
- `server/modules/website/website.routes.ts`
- `server/modules/website/website.seed.ts`
- `server/modules/website/website.service.ts`
- `server/modules/website/website.types.ts`
- `src/App.tsx`
- `src/data/college.ts`
- `src/index.css`
- `src/main.tsx`
- `src/modules/website/components/DepartmentCard.tsx`
- `src/modules/website/components/StaffCard.tsx`
- `src/modules/website/components/index.ts`
- `src/modules/website/departments/DepartmentProfilePage.tsx`
- `src/modules/website/departments/DepartmentsPage.tsx`
- `src/modules/website/staff/StaffDirectoryPage.tsx`
- `src/modules/website/staff/StaffProfilePage.tsx`
- `src/modules/website/website-api.ts`
- `src/modules/website/website-media.ts`
- `src/modules/website/website-types.ts`
- `src/website/PublicWebsite.tsx`
- `src/website/components/CollegeChatbot.tsx`
- `src/website/components/CookieConsentBanner.tsx`
- `src/website/components/CourseCard.tsx`
- `src/website/components/Hero.tsx`
- `src/website/components/PortalAccessModal.tsx`
- `src/website/components/PublicVerifyEnquireModals.tsx`
- `src/website/components/WebsiteFooter.tsx`
- `src/website/components/WebsiteHeader.tsx`
- `src/website/components/index.ts`
- `src/website/events/EventDetailPage.tsx`
- `src/website/events/EventRegistrationConfirmationPage.tsx`
- `src/website/events/EventRegistrationPage.tsx`
- `src/website/events/EventsPage.tsx`
- `src/website/events/GraduationPage.tsx`
- `src/website/events/PublicEventCalendarPage.tsx`
- `src/website/events/PublicTicketVerifyPage.tsx`
- `src/website/events/eventBannerKeys.ts`
- `src/website/events/eventsApi.ts`
- `src/website/pages/About.tsx`
- `src/website/pages/Academics.tsx`
- `src/website/pages/Admissions.tsx`
- `src/website/pages/Apply.tsx`
- `src/website/pages/CampusLife.tsx`
- `src/website/pages/Contact.tsx`
- `src/website/pages/CourseDetails.tsx`
- `src/website/pages/Home.tsx`
- `src/website/pages/News.tsx`
- `src/website/pages/PublicGovernancePages.tsx`
- `src/website/pages/Resources.tsx`
- `src/website/pages/StudentPortalGuide.tsx`
- `vite.config.ts`


---

## `package.json`

```json
{
  "name": "react-example",
  "private": true,
  "version": "0.0.0",
  "type": "module",
  "scripts": {
    "dev": "tsx server.ts",
    "start": "tsx server.ts",
    "build": "vite build",
    "preview": "vite preview",
    "clean": "rm -rf dist server.js",
    "lint": "tsc --noEmit",
    "test": "tsx --test tests/*.test.ts"
  },
  "dependencies": {
    "@google/genai": "^2.4.0",
    "@tailwindcss/vite": "^4.3.3",
    "@types/pg": "^8.23.1",
    "@types/qrcode": "^1.5.6",
    "@types/ws": "^8.18.2",
    "@vitejs/plugin-react": "^6.1.1",
    "canvas-confetti": "^1.9.4",
    "dotenv": "^17.2.3",
    "drizzle-kit": "^0.31.11",
    "drizzle-orm": "^0.45.4",
    "express": "^4.21.2",
    "firebase": "^13.3.0",
    "firebase-admin": "^14.5.1",
    "jspdf": "^4.2.1",
    "lucide-react": "^0.546.0",
    "motion": "^12.23.24",
    "pg": "^8.23.1",
    "qrcode": "^1.5.4",
    "react": "^19.0.1",
    "react-dom": "^19.0.1",
    "vite": "^8.3.0",
    "ws": "^8.23.0"
  },
  "devDependencies": {
    "@types/canvas-confetti": "^1.9.0",
    "@types/express": "^4.17.21",
    "@types/node": "^22.14.0",
    "@types/react": "^19.3.0",
    "@types/react-dom": "^19.3.0",
    "autoprefixer": "^10.4.21",
    "esbuild": "^0.25.0",
    "tailwindcss": "^4.3.3",
    "tsx": "^4.21.0",
    "typescript": "^7.0.2"
  }
}
```


---

## `server.ts`

```typescript
import http from 'node:http';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { createServer as createViteServer } from 'vite';
import staffRoutes from './server/modules/staff/staff.routes.ts';
import usersRoutes from './server/modules/users/users.routes.ts';
import documentsRoutes from './server/modules/documents/documents.routes.ts';
import registrationRoutes from './server/modules/registration/registration.routes.ts';
import authRoutes from './server/modules/auth/auth.routes.ts';
import mfaRoutes from './server/modules/mfa/mfa.routes.ts';
import accountRoutes from './server/modules/account/account.routes.ts';
import notificationsRoutes from './server/modules/notifications/notifications.routes.ts';
import signaturesRoutes from './server/modules/signatures/signatures.routes.ts';
import sisRoutes from './server/modules/sis/sis.routes.ts';
import platformRoutes, {
  studentAcademicRoutes as platformStudentAcademicRoutes,
} from './server/modules/platform/platform.routes.ts';
import publicWebsiteRoutes from './server/modules/website/public.routes.ts';
import websiteCmsRoutes from './server/modules/website/website.routes.ts';
import admissionsRoutes from './server/modules/admissions/admissions.routes.ts';
import {
  publicEventsRoutes,
  staffEventsRoutes,
} from './server/modules/events/events.routes.ts';
import {
  absenceRoutes,
  managementRoutes,
  teachingRoutes,
  studentAcademicRoutes as teachingStudentAcademicRoutes,
} from './server/modules/teaching/teaching.routes.ts';
import {
  studentSecureExamRoutes,
  supervisorSecureExamRoutes,
} from './server/modules/exams/secure/secureExam.routes.ts';
import { secureExamService } from './server/modules/exams/secure/secureExam.service.ts';
import { attachExamMessagingWebSocket } from './server/modules/exams/secure/examMessagingWs.ts';
import {
  mpesaWebhookRoutes,
  staffFinanceRoutes,
  studentFeesRoutes,
} from './server/modules/finance/finance.routes.ts';
import { studentAcademicRoutes } from './server/modules/student/studentAcademic.routes.ts';
import portalCapabilitiesRoutes from './server/modules/portal/capabilities.routes.ts';
import {
  academicCertificationRoutes,
  adminCertificationRoutes,
  candidateCertificationRoutes,
  examAdminRoutes,
  examCreditRoutes,
  invigilatorRoutes,
  publicCertVerifyRoutes,
} from './server/modules/certification/certification.routes.ts';
import { isPostgresConfigured } from './src/db/index.ts';
import { ensurePostgresSeeded } from './server/lib/pg-sync.ts';
import { enforceAccountSecurityGate } from './server/middleware/auth.ts';
import qrCodesRouter from './server/modules/qr/qr.routes.ts';
import {
  awardingBodiesRoutes,
  certificationFrameworkRoutes,
  learningRoutes,
  qualificationsRoutes,
  studentQualificationsRoutes,
} from './server/modules/certification/multiBodyCertification.routes.ts';
import { skillsRoutes } from './server/modules/certification/skillsMastery.routes.ts';
import { examEngineExtensionsRoutes } from './server/modules/certification/examEngineExtensions.routes.ts';
import { aiAssessmentRoutes } from './server/modules/certification/aiAssessment.routes.ts';
import { analyticsRoutes } from './server/modules/analytics/academicAnalytics.routes.ts';
import { interventionsRoutes } from './server/modules/interventions/academicInterventions.routes.ts';

async function startServer() {
  const app = express();
  const server = http.createServer(app);
  const PORT = Number(process.env.PORT ?? 3000);
  const isProd = process.env.NODE_ENV === 'production';

  app.use(express.json({ limit: '35mb' }));

  // Healthcheck
  app.get('/api/health', (_req, res) => {
    res.json({ success: true, status: 'ok', service: 'hi-tech-college-portal' });
  });

  // Lazy Cloud SQL initialization & store hydration on first incoming API request
  app.use('/api', async (req, _res, next) => {
    if (req.path !== '/health' && isPostgresConfigured()) {
      try {
        await ensurePostgresSeeded();
      } catch (err) {
        console.error('Lazy Cloud SQL seed/hydration warning:', err);
      }
    }
    next();
  });

  // Enforce mandatory first-login password change & email verification on all protected APIs
  app.use('/api', enforceAccountSecurityGate);

  // Backend API Modules
  app.use('/api/public/events', publicEventsRoutes);
  app.use('/api/public', publicWebsiteRoutes);
  app.use('/api/website', websiteCmsRoutes);
  app.use('/api/events', staffEventsRoutes);
  app.use('/api/admissions', admissionsRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api/mfa', mfaRoutes);
  app.use('/api/account', accountRoutes);
  app.use('/api/notifications', notificationsRoutes);
  app.use('/api/staff', staffRoutes);
  app.use('/api/users', usersRoutes);
  app.use('/api/portal', portalCapabilitiesRoutes);
  app.use('/api/documents', documentsRoutes);
  app.use('/api/signatures', signaturesRoutes);
  app.use('/api/registrations', registrationRoutes);
  app.use('/api/sis', sisRoutes);
  app.use('/api/platform', platformRoutes);
  app.use('/api/teaching', teachingRoutes);
  app.use('/api/absence', absenceRoutes);
  app.use('/api/student/academic', teachingStudentAcademicRoutes);
  app.use('/api/student/academic', platformStudentAcademicRoutes);
  app.use('/api/management', managementRoutes);
  app.use('/api/student/exam-sessions', studentSecureExamRoutes);
  app.use('/api/exams/supervisor', supervisorSecureExamRoutes);
  app.use('/api/exam-supervisor', supervisorSecureExamRoutes);
  app.use('/api/public/verify-certificate', publicCertVerifyRoutes);
  app.use('/api/admin', adminCertificationRoutes);
  app.use('/api/academic', academicCertificationRoutes);
  app.use('/api/exam-credits', examCreditRoutes);
  app.use('/api/exam-admin', examAdminRoutes);
  app.use('/api/invigilator', invigilatorRoutes);
  app.use('/api/candidate', candidateCertificationRoutes);
  app.use('/api/student/fees', studentFeesRoutes);
  app.use('/api/student/academic', studentAcademicRoutes);
  app.use('/api/payments', mpesaWebhookRoutes);
  app.use('/api/finance', staffFinanceRoutes);
  app.use('/api/qr-codes', qrCodesRouter);
  app.use('/api/awarding-bodies', awardingBodiesRoutes);
  app.use('/api/qualifications', qualificationsRoutes);
  app.use('/api/student-qualifications', studentQualificationsRoutes);
  app.use('/api/learning', learningRoutes);
  app.use('/api/certification', certificationFrameworkRoutes);
  app.use('/api/skills', skillsRoutes);
  app.use('/api/exam-engine', examEngineExtensionsRoutes);
  app.use('/api/ai-assessment', aiAssessmentRoutes);
  app.use('/api/analytics', analyticsRoutes);
  app.use('/api/interventions', interventionsRoutes);

  // Explicit 404 for unknown API paths so HTML fallback never masks missing routes
  app.use('/api', (_req, res) => {
    res.status(404).json({ success: false, error: 'API endpoint not found.' });
  });

  // Structured API error handler
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const message = err instanceof Error ? err.message : 'Internal server error.';
    res.status(500).json({ success: false, error: message });
  });

  if (!isProd) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // Server-authoritative expiry sweep for active exam sessions (single coordinated interval)
  setInterval(() => {
    try {
      secureExamService.expireActiveSessions();
    } catch {
      // Ignore transient sweep errors
    }
  }, 60_000).unref();

  attachExamMessagingWebSocket(server);

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`HI-TECH College full-stack portal listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start HI-TECH College server:', err);
  process.exit(1);
});
```


---

## `server/modules/website/public.routes.ts`

```typescript
import crypto from 'node:crypto';
import { Router } from 'express';
import { getDb, saveDb } from '../../data/store.ts';
import { websiteService } from './website.service.ts';

const router = Router();
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Unauthenticated Public College Website APIs.
 * STRICT PRIVACY: Only PUBLISHED + showOnPublicWebsite records are exposed;
 * phone numbers, home addresses, contracts, and salary bands are stripped.
 */
router.get('/staff', (req, res) => {
  const data = websiteService.listPublicStaff({
    q: typeof req.query.q === 'string' ? req.query.q : undefined,
    category: typeof req.query.category === 'string' ? req.query.category : undefined,
    departmentId: typeof req.query.departmentId === 'string' ? req.query.departmentId : undefined,
    page: req.query.page ? Number(req.query.page) : 1,
    pageSize: req.query.pageSize ? Number(req.query.pageSize) : 12,
  });
  res.json({ success: true, data });
});

router.get('/staff/:slug', (req, res) => {
  const profile = websiteService.getPublicStaffBySlug(String(req.params.slug));
  if (!profile) {
    res.status(404).json({
      success: false,
      error: 'Published staff profile not found.',
    });
    return;
  }
  res.json({ success: true, data: profile });
});

router.get('/departments', (req, res) => {
  const data = websiteService.listPublicDepartments({
    q: typeof req.query.q === 'string' ? req.query.q : undefined,
    page: req.query.page ? Number(req.query.page) : 1,
    pageSize: req.query.pageSize ? Number(req.query.pageSize) : 12,
  });
  res.json({ success: true, data });
});

router.get('/departments/:slug', (req, res) => {
  const department = websiteService.getPublicDepartmentBySlug(String(req.params.slug));
  if (!department) {
    res.status(404).json({
      success: false,
      error: 'Published department profile not found.',
    });
    return;
  }
  res.json({ success: true, data: department });
});

router.post('/newsletter/subscribe', (req, res) => {
  const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const source = typeof req.body?.source === 'string' && req.body.source.trim()
    ? req.body.source.trim().slice(0, 48)
    : 'website-footer';

  if (!rawEmail || !EMAIL_PATTERN.test(rawEmail)) {
    res.status(400).json({
      success: false,
      error: 'Please enter a valid email address.',
    });
    return;
  }

  const db = getDb();
  const existing = db.newsletterSubscribers.find((sub) => sub.email === rawEmail);
  if (existing) {
    res.status(200).json({
      success: true,
      data: {
        alreadySubscribed: true,
        email: existing.email,
        message: 'This email address is already subscribed to HI-TECH College updates.',
      },
    });
    return;
  }

  const record = {
    id: `news-sub-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    email: rawEmail,
    source,
    status: 'ACTIVE' as const,
    subscribedAt: new Date().toISOString(),
  };

  db.newsletterSubscribers.unshift(record);
  saveDb(db);

  res.status(201).json({
    success: true,
    data: {
      alreadySubscribed: false,
      email: record.email,
      message: 'Thank you! Your subscription has been confirmed.',
    },
  });
});

const ALLOWED_CONSENT_ACTIONS = new Set([
  'accept_all',
  'reject_optional',
  'customize',
  'withdraw',
]);

router.post('/cookie-consent', (req, res) => {
  const version =
    typeof req.body?.version === 'string' && req.body.version.trim()
      ? req.body.version.trim().slice(0, 32)
      : '2026-11-v1';
  const rawAction = typeof req.body?.action === 'string' ? req.body.action.trim() : 'customize';
  const action = ALLOWED_CONSENT_ACTIONS.has(rawAction)
    ? (rawAction as 'accept_all' | 'reject_optional' | 'customize' | 'withdraw')
    : 'customize';

  const record = {
    id: `consent-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    version,
    action,
    functional: Boolean(req.body?.functional),
    analytics: Boolean(req.body?.analytics),
    marketing: Boolean(req.body?.marketing),
    recordedAt: new Date().toISOString(),
  };

  const db = getDb();
  db.cookieConsentAudits.unshift(record);
  if (db.cookieConsentAudits.length > 500) {
    db.cookieConsentAudits.length = 500;
  }
  saveDb(db);

  res.status(201).json({
    success: true,
    data: {
      id: record.id,
      version: record.version,
      action: record.action,
      recordedAt: record.recordedAt,
    },
  });
});

export default router;
```


---

## `server/modules/website/website.routes.ts`

```typescript
import { Router } from 'express';
import { requireAuth, requirePermission } from '../../middleware/auth.ts';
import { STAFF_PERMISSIONS } from '../staff/staff.permissions.ts';
import { websiteService } from './website.service.ts';

const router = Router();
router.use(requireAuth);

router.get(
  '/summary',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_CONTENT_VIEW),
  (_req, res) => {
    res.json({ success: true, data: websiteService.getCmsSummary() });
  }
);

router.get(
  '/staff',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_STAFF_VIEW),
  (req, res) => {
    const data = websiteService.listCmsStaff({
      q: typeof req.query.q === 'string' ? req.query.q : undefined,
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
      category: typeof req.query.category === 'string' ? req.query.category : undefined,
      departmentId: typeof req.query.departmentId === 'string' ? req.query.departmentId : undefined,
    });
    res.json({ success: true, data });
  }
);

router.post(
  '/staff',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_STAFF_CREATE),
  (req, res) => {
    try {
      const created = websiteService.createStaffProfile(req.staffUser!, req.body ?? {});
      res.status(201).json({ success: true, data: created });
    } catch (err) {
      res.status(400).json({
        success: false,
        error: err instanceof Error ? err.message : 'Unable to create staff profile.',
      });
    }
  }
);

router.patch(
  '/staff/:id',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_STAFF_EDIT),
  (req, res) => {
    try {
      const updated = websiteService.updateStaffProfile(
        req.staffUser!,
        String(req.params.id),
        req.body ?? {}
      );
      res.json({ success: true, data: updated });
    } catch (err) {
      res.status(400).json({
        success: false,
        error: err instanceof Error ? err.message : 'Unable to update staff profile.',
      });
    }
  }
);

router.post(
  '/staff/:id/submit',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_STAFF_EDIT),
  (req, res) => {
    try {
      const updated = websiteService.transitionStaffStatus(
        req.staffUser!,
        String(req.params.id),
        'SUBMIT'
      );
      res.json({ success: true, data: updated });
    } catch (err) {
      res.status(400).json({ success: false, error: err instanceof Error ? err.message : 'Error' });
    }
  }
);

router.post(
  '/staff/:id/approve',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_CONTENT_APPROVE),
  (req, res) => {
    try {
      const updated = websiteService.transitionStaffStatus(
        req.staffUser!,
        String(req.params.id),
        'APPROVE'
      );
      res.json({ success: true, data: updated });
    } catch (err) {
      res.status(400).json({ success: false, error: err instanceof Error ? err.message : 'Error' });
    }
  }
);

router.post(
  '/staff/:id/publish',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_STAFF_PUBLISH),
  (req, res) => {
    try {
      const updated = websiteService.transitionStaffStatus(
        req.staffUser!,
        String(req.params.id),
        'PUBLISH'
      );
      res.json({ success: true, data: updated });
    } catch (err) {
      res.status(400).json({ success: false, error: err instanceof Error ? err.message : 'Error' });
    }
  }
);

router.post(
  '/staff/:id/archive',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_STAFF_ARCHIVE),
  (req, res) => {
    try {
      const updated = websiteService.transitionStaffStatus(
        req.staffUser!,
        String(req.params.id),
        'ARCHIVE'
      );
      res.json({ success: true, data: updated });
    } catch (err) {
      res.status(400).json({ success: false, error: err instanceof Error ? err.message : 'Error' });
    }
  }
);

router.get(
  '/staff/export/csv',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_STAFF_VIEW),
  (req, res) => {
    const csv = websiteService.exportPublicDirectoryCsv(req.staffUser!);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="hitech-public-staff-directory.csv"');
    res.send(csv);
  }
);

router.get(
  '/departments',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_DEPT_VIEW),
  (req, res) => {
    const data = websiteService.listCmsDepartments({
      q: typeof req.query.q === 'string' ? req.query.q : undefined,
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
    });
    res.json({ success: true, data });
  }
);

router.post(
  '/departments',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_DEPT_CREATE),
  (req, res) => {
    try {
      const created = websiteService.createDepartment(req.staffUser!, req.body ?? {});
      res.status(201).json({ success: true, data: created });
    } catch (err) {
      res.status(400).json({
        success: false,
        error: err instanceof Error ? err.message : 'Unable to create department.',
      });
    }
  }
);

router.patch(
  '/departments/:id',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_DEPT_EDIT),
  (req, res) => {
    try {
      const updated = websiteService.updateDepartment(
        req.staffUser!,
        String(req.params.id),
        req.body ?? {}
      );
      res.json({ success: true, data: updated });
    } catch (err) {
      res.status(400).json({
        success: false,
        error: err instanceof Error ? err.message : 'Unable to update department.',
      });
    }
  }
);

router.post(
  '/departments/:id/submit',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_DEPT_EDIT),
  (req, res) => {
    try {
      const updated = websiteService.transitionDepartmentStatus(
        req.staffUser!,
        String(req.params.id),
        'SUBMIT'
      );
      res.json({ success: true, data: updated });
    } catch (err) {
      res.status(400).json({ success: false, error: err instanceof Error ? err.message : 'Error' });
    }
  }
);

router.post(
  '/departments/:id/approve',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_CONTENT_APPROVE),
  (req, res) => {
    try {
      const updated = websiteService.transitionDepartmentStatus(
        req.staffUser!,
        String(req.params.id),
        'APPROVE'
      );
      res.json({ success: true, data: updated });
    } catch (err) {
      res.status(400).json({ success: false, error: err instanceof Error ? err.message : 'Error' });
    }
  }
);

router.post(
  '/departments/:id/publish',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_DEPT_PUBLISH),
  (req, res) => {
    try {
      const updated = websiteService.transitionDepartmentStatus(
        req.staffUser!,
        String(req.params.id),
        'PUBLISH'
      );
      res.json({ success: true, data: updated });
    } catch (err) {
      res.status(400).json({ success: false, error: err instanceof Error ? err.message : 'Error' });
    }
  }
);

router.post(
  '/departments/:id/archive',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_DEPT_EDIT),
  (req, res) => {
    try {
      const updated = websiteService.transitionDepartmentStatus(
        req.staffUser!,
        String(req.params.id),
        'ARCHIVE'
      );
      res.json({ success: true, data: updated });
    } catch (err) {
      res.status(400).json({ success: false, error: err instanceof Error ? err.message : 'Error' });
    }
  }
);

router.post(
  '/departments/:id/assign-staff',
  requirePermission(STAFF_PERMISSIONS.WEBSITE_DEPT_ASSIGN_STAFF),
  (req, res) => {
    try {
      const assignments = Array.isArray(req.body?.assignments) ? req.body.assignments : [];
      const result = websiteService.assignStaffToDepartment(
        req.staffUser!,
        String(req.params.id),
        assignments
      );
      res.json({ success: true, data: result });
    } catch (err) {
      res.status(400).json({
        success: false,
        error: err instanceof Error ? err.message : 'Failed to assign department staff.',
      });
    }
  }
);

export default router;
```


---

## `server/modules/website/website.seed.ts`

```typescript
import type {
  AdmissionApplicationRecord,
  DepartmentStaffAssignmentRecord,
  WebsiteAuditLogRecord,
  WebsiteDepartmentRecord,
  WebsiteStaffProfileRecord,
} from './website.types.ts';

export const SEED_WEBSITE_DEPARTMENTS: WebsiteDepartmentRecord[] = [
  {
    id: 'wdept-ict',
    slug: 'ict-computer-science',
    code: 'ICT-CS',
    name: 'ICT & Computer Science',
    shortDescription:
      'TVET CDACC & KNEC-accredited software engineering, networking, cybersecurity, and database administration programmes.',
    overview:
      'The Department of ICT & Computer Science prepares industry-ready software engineers, network architects, cloud administrators, and cybersecurity practitioners through hands-on project laboratories and structured industrial attachments across Kenya’s technology sector.',
    bannerImageUrl: '/src/assets/images/hitech_computing_lab_1794981896260.jpg',
    hodStaffProfileId: 'wstaff-njeri-kamau',
    contactEmail: 'ict@hitech.ac.ke',
    officeLocation: 'Block B, 2nd Floor — Computing & Innovation Wing, Nairobi Main Campus',
    campusName: 'Nairobi Main Campus & Westlands Technology Park',
    programmes: [
      {
        code: 'DICT-L6',
        title: 'Diploma in Information Communication Technology (DICT Level 6)',
        level: 'Diploma',
        duration: '2 Years (6 Trimesters)',
        entryRequirements: 'KCSE Mean Grade C- (Minus) or Certificate in ICT Level 5',
        studyModes: ['Full-time', 'Evening', 'Weekend'],
        examiningBody: 'TVET CDACC',
      },
      {
        code: 'CICT-L5',
        title: 'Certificate in Information Communication Technology (CICT Level 5)',
        level: 'Certificate',
        duration: '1 Year (3 Trimesters)',
        entryRequirements: 'KCSE Mean Grade D (Plain)',
        studyModes: ['Full-time', 'Evening'],
        examiningBody: 'TVET CDACC',
      },
      {
        code: 'CYB-L6',
        title: 'Diploma in Cyber Security & Digital Forensics',
        level: 'Diploma',
        duration: '2 Years (6 Trimesters)',
        entryRequirements: 'KCSE Mean Grade C- (Minus) with C- in English and Mathematics',
        studyModes: ['Full-time', 'Part-time', 'Online'],
        examiningBody: 'HI-TECH / CDACC',
      },
    ],
    facilities: [
      '40-seat Software Engineering & Cloud Sandbox Lab',
      'Cisco & MikroTik Enterprise Networking Rack Laboratory',
      'Hardware Diagnostics & Preventive Maintenance Bench',
      'High-speed redundant fiber campus intranet and digital resource repository',
    ],
    learningOutcomes: [
      'Architect and deploy secure full-stack web, mobile, and enterprise applications.',
      'Administer Linux/Windows server infrastructure and relational PostgreSQL databases.',
      'Configure switched/routed enterprise networks and perform security vulnerability audits.',
    ],
    careerOpportunities: [
      'Full-Stack Software Developer',
      'Network & Systems Administrator',
      'Database Administrator (DBA)',
      'Information Security Analyst',
      'IT Support & Cloud Engineer',
    ],
    announcements: [
      {
        id: 'ann-ict-1',
        title: 'May & September 2026 DICT Level 6 Applications Open',
        date: '2026-04-02',
        summary: 'Practical lab induction and coding bootcamp included for all new Level 5 & Level 6 entrants.',
      },
    ],
    faqs: [
      {
        question: 'Do trainees need their own laptops from day one?',
        answer:
          'Every ICT student receives scheduled workstation access in our Nairobi and Westlands laboratories. Personal laptops are helpful for home practice but are not mandatory for practical assessments.',
      },
      {
        question: 'Is industrial attachment included in the Diploma programme?',
        answer:
          'Yes. All Level 6 Diploma trainees complete a supervised 12-week industrial attachment prior to graduation.',
      },
    ],
    featured: true,
    displayOrder: 1,
    showOnPublicWebsite: true,
    status: 'PUBLISHED',
    submittedAt: '2026-01-12T08:00:00.000Z',
    approvedAt: '2026-01-12T09:00:00.000Z',
    approvedById: 'usr-principal-001',
    approvedByName: 'Dr. Bernard K. Maina',
    publishedAt: '2026-01-12T09:05:00.000Z',
    archivedAt: null,
    updatedById: 'usr-comms-001',
    updatedByName: 'N. Muthoni',
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-02-10T10:00:00.000Z',
    seoTitle: 'Department of ICT & Computer Science | HI-TECH College Kenya',
    seoDescription:
      'Explore accredited DICT Level 6, Certificate in ICT, and Cybersecurity programmes at HI-TECH College.',
  },
  {
    id: 'wdept-business',
    slug: 'business-management',
    code: 'BUS-MGT',
    name: 'Business & Management',
    shortDescription:
      'Strategic management, human resource leadership, supply chain operations, and entrepreneurship.',
    overview:
      'The Department of Business & Management equips future executives, supervisors, procurement officers, and entrepreneurs with practical financial, organizational, and digital commerce skills tailored to East African enterprises.',
    bannerImageUrl: '/src/assets/images/dept_business_finance_1795068915149.jpg',
    hodStaffProfileId: 'wstaff-grace-nyambura',
    contactEmail: 'business@hitech.ac.ke',
    officeLocation: 'Block A, 3rd Floor — School of Business Studies, Nairobi Main Campus',
    campusName: 'Nairobi Main Campus & Mombasa Coastal Campus',
    programmes: [
      {
        code: 'DBM-L6',
        title: 'Diploma in Business Management',
        level: 'Diploma',
        duration: '2 Years (6 Trimesters)',
        entryRequirements: 'KCSE Mean Grade C- (Minus) or equivalent Certificate',
        studyModes: ['Full-time', 'Evening', 'Online'],
        examiningBody: 'KNEC',
      },
      {
        code: 'DSCM-L6',
        title: 'Diploma in Supply Chain & Procurement Management',
        level: 'Diploma',
        duration: '2 Years (6 Trimesters)',
        entryRequirements: 'KCSE Mean Grade C- (Minus)',
        studyModes: ['Full-time', 'Evening'],
        examiningBody: 'KNEC / TVET CDACC',
      },
    ],
    facilities: [
      'Executive Case-Study Seminar Hall with Smart Projection',
      'Enterprise Resource Planning (ERP) Simulation Desk',
      'Student Entrepreneurship & Business Incubation Clinic',
    ],
    learningOutcomes: [
      'Formulate operational plans, budgets, and commercial strategies for SMEs and corporate firms.',
      'Apply Kenya Public Procurement and Supply Chain regulatory frameworks.',
    ],
    careerOpportunities: [
      'Business Operations Executive',
      'Procurement & Supply Chain Officer',
      'Human Resource Assistant',
      'Enterprise Development Consultant',
    ],
    announcements: [
      {
        id: 'ann-bus-1',
        title: 'Evening Executive Classes for Working Professionals',
        date: '2026-03-18',
        summary: 'Flexible 5:30 PM – 8:00 PM schedules available for Diploma in Business Management cohorts.',
      },
    ],
    faqs: [
      {
        question: 'Can working students enroll in evening or online sessions?',
        answer: 'Yes. We offer evening and hybrid delivery modes alongside full-time day classes.',
      },
    ],
    featured: true,
    displayOrder: 2,
    showOnPublicWebsite: true,
    status: 'PUBLISHED',
    submittedAt: '2026-01-12T08:00:00.000Z',
    approvedAt: '2026-01-12T09:00:00.000Z',
    approvedById: 'usr-principal-001',
    approvedByName: 'Dr. Bernard K. Maina',
    publishedAt: '2026-01-12T09:10:00.000Z',
    archivedAt: null,
    updatedById: 'usr-comms-001',
    updatedByName: 'N. Muthoni',
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-02-08T10:00:00.000Z',
    seoTitle: 'Department of Business & Management | HI-TECH College',
    seoDescription: 'Accredited KNEC & CDACC Diploma courses in Business, HR, and Supply Chain Management.',
  },
  {
    id: 'wdept-accounting',
    slug: 'accounting-finance',
    code: 'ACC-FIN',
    name: 'Accounting & Finance',
    shortDescription:
      'KASNEB Certified Public Accountants (CPA), ATD, CIFA tuition and computerized accounting practice.',
    overview:
      'Registered as an official KASNEB Accredited Tuition & Examination Centre, the Accounting & Finance department combines rigorous exam preparation with practical ERP accounting, taxation, and statutory audit tooling.',
    bannerImageUrl: '/src/assets/images/hitech_innovation_campus_1794981896251.jpg',
    hodStaffProfileId: 'wstaff-daniel-kiprop',
    contactEmail: 'accounting@hitech.ac.ke',
    officeLocation: 'Block A, 2nd Floor — Finance & KASNEB Centre, Nairobi Main Campus',
    campusName: 'Nairobi Main Campus',
    programmes: [
      {
        code: 'CPA-K',
        title: 'Certified Public Accountants (CPA Foundation to Advanced)',
        level: 'Professional',
        duration: '6 Months per Level',
        entryRequirements: 'KCSE Mean Grade C+ (Plus) with C+ in English & Mathematics, or ATD',
        studyModes: ['Full-time', 'Evening', 'Weekend'],
        examiningBody: 'KASNEB',
      },
      {
        code: 'ATD-K',
        title: 'Accounting Technicians Diploma (ATD Levels I–III)',
        level: 'Diploma',
        duration: '1.5 Years',
        entryRequirements: 'KCSE Mean Grade C- (Minus)',
        studyModes: ['Full-time', 'Evening'],
        examiningBody: 'KASNEB',
      },
    ],
    facilities: [
      'Sage, QuickBooks & SAP Business One Practice Lab',
      'Quiet Revision & Past-Paper Research Lounge',
    ],
    learningOutcomes: [
      'Prepare IFRS-compliant financial statements, tax returns, and management cost reports.',
      'Execute computerized bookkeeping, payroll reconciliation, and internal audit testing.',
    ],
    careerOpportunities: [
      'Certified Public Accountant',
      'Audit & Tax Associate',
      'Financial Controller',
      'Credit & Treasury Analyst',
    ],
    announcements: [],
    faqs: [
      {
        question: 'Does HI-TECH College assist with KASNEB exam booking?',
        answer: 'Yes, our Examinations & KASNEB Desk guides candidates through student registration and exemptions.',
      },
    ],
    featured: true,
    displayOrder: 3,
    showOnPublicWebsite: true,
    status: 'PUBLISHED',
    submittedAt: '2026-01-12T08:00:00.000Z',
    approvedAt: '2026-01-12T09:00:00.000Z',
    approvedById: 'usr-principal-001',
    approvedByName: 'Dr. Bernard K. Maina',
    publishedAt: '2026-01-12T09:15:00.000Z',
    archivedAt: null,
    updatedById: 'usr-comms-001',
    updatedByName: 'N. Muthoni',
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-02-05T10:00:00.000Z',
  },
  {
    id: 'wdept-hospitality',
    slug: 'hospitality-tourism',
    code: 'HOS-TRM',
    name: 'Hospitality & Tourism',
    shortDescription:
      'Hotel operations, culinary arts, front-office management, and eco-tourism management.',
    overview:
      'Training refined hospitality supervisors, culinary practitioners, and travel specialists for Kenya’s leading hotels, safari lodges, airlines, and coastal resorts.',
    bannerImageUrl: '/src/assets/images/campus_hero_banner_1794587290452.jpg',
    hodStaffProfileId: null,
    contactEmail: 'hospitality@hitech.ac.ke',
    officeLocation: 'Hospitality Demonstration Pavilion, Mombasa Coastal & Nairobi Campuses',
    campusName: 'Mombasa Coastal Campus & Nairobi Main Campus',
    programmes: [
      {
        code: 'DHM-L6',
        title: 'Diploma in Hospitality & Catering Management',
        level: 'Diploma',
        duration: '2 Years (6 Trimesters)',
        entryRequirements: 'KCSE Mean Grade C- (Minus)',
        studyModes: ['Full-time'],
        examiningBody: 'TVET CDACC / KNEC',
      },
      {
        code: 'TTM-L5',
        title: 'Certificate in Tour Guiding & Travel Operations',
        level: 'Certificate',
        duration: '1 Year (3 Trimesters)',
        entryRequirements: 'KCSE Mean Grade D (Plain)',
        studyModes: ['Full-time'],
        examiningBody: 'KNEC',
      },
    ],
    facilities: [
      'Commercial Production Kitchen & Pastry Studio',
      'Simulated Hotel Front-Desk & Reservations Suite',
      'Coastal Eco-Tourism Field Immersion Programme',
    ],
    learningOutcomes: [
      'Manage hotel front-office, housekeeping, food production, and guest experience operations.',
      'Design sustainable travel itineraries and event hospitality packages.',
    ],
    careerOpportunities: [
      'Hotel Duty Manager',
      'Executive Sous Chef',
      'Tour & Travel Coordinator',
      'Events & Banqueting Supervisor',
    ],
    announcements: [],
    faqs: [],
    featured: false,
    displayOrder: 4,
    showOnPublicWebsite: true,
    status: 'PUBLISHED',
    submittedAt: '2026-01-12T08:00:00.000Z',
    approvedAt: '2026-01-12T09:00:00.000Z',
    approvedById: 'usr-principal-001',
    approvedByName: 'Dr. Bernard K. Maina',
    publishedAt: '2026-01-12T09:20:00.000Z',
    archivedAt: null,
    updatedById: 'usr-comms-001',
    updatedByName: 'N. Muthoni',
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-02-01T10:00:00.000Z',
  },
  {
    id: 'wdept-engineering',
    slug: 'engineering-technical-studies',
    code: 'ENG-TECH',
    name: 'Engineering & Technical Studies',
    shortDescription:
      'Electrical power installation, telecommunications, solar PV systems, and mechatronics.',
    overview:
      'Combining NITA, TVET CDACC, and KNEC workshop competence standards, Engineering & Technical Studies develops licensed electrical technicians, embedded robotics engineers, and industrial automation specialists.',
    bannerImageUrl: '/src/assets/images/dept_engineering_lab_1795068915130.jpg',
    hodStaffProfileId: 'wstaff-peter-kamau',
    contactEmail: 'engineering@hitech.ac.ke',
    officeLocation: 'Engineering Workshop Block, Westlands Technology Park Campus',
    campusName: 'Westlands Technology Park Campus',
    programmes: [
      {
        code: 'DEE-L6',
        title: 'Diploma in Electrical & Electronics Engineering (Power Option)',
        level: 'Diploma',
        duration: '3 Years',
        entryRequirements: 'KCSE Mean Grade C- (Minus) with C- in Mathematics and Physics',
        studyModes: ['Full-time', 'Evening'],
        examiningBody: 'KNEC / TVET CDACC',
      },
      {
        code: 'SPV-L5',
        title: 'Certificate in Solar PV & Renewable Energy Installation',
        level: 'Certificate',
        duration: '1 Year',
        entryRequirements: 'KCSE Mean Grade D (Plain)',
        studyModes: ['Full-time'],
        examiningBody: 'NITA / EPRA Aligned',
      },
    ],
    facilities: [
      'Three-Phase Power & Motor Control Training Bay',
      'Embedded Microcontrollers, PCB & Robotics Studio',
      'EPRA-Aligned Solar Photovoltaic Roof Testbed',
    ],
    learningOutcomes: [
      'Design, wire, inspect, and commission domestic and industrial electrical installations safely.',
      'Troubleshoot programmable logic controllers (PLCs), solar inverters, and sensor networks.',
    ],
    careerOpportunities: [
      'Electrical Technician (EPRA T1/T2 pathway)',
      'Industrial Automation Technician',
      'Renewable Energy Field Engineer',
      'Telecommunications Rig Specialist',
    ],
    announcements: [],
    faqs: [],
    featured: true,
    displayOrder: 5,
    showOnPublicWebsite: true,
    status: 'PUBLISHED',
    submittedAt: '2026-01-12T08:00:00.000Z',
    approvedAt: '2026-01-12T09:00:00.000Z',
    approvedById: 'usr-principal-001',
    approvedByName: 'Dr. Bernard K. Maina',
    publishedAt: '2026-01-12T09:25:00.000Z',
    archivedAt: null,
    updatedById: 'usr-comms-001',
    updatedByName: 'N. Muthoni',
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-02-01T10:00:00.000Z',
  },
  {
    id: 'wdept-ai',
    slug: 'artificial-intelligence-data-science',
    code: 'AI-DS',
    name: 'Artificial Intelligence & Data Science',
    shortDescription:
      'Applied machine learning, statistical data analytics, Python engineering, and responsible AI governance.',
    overview:
      'Positioned at HI-TECH’s Westlands Technology Park Campus, this flagship department delivers specialised training in data engineering, computer vision, natural language processing, and applied machine learning systems.',
    bannerImageUrl: '/src/assets/images/hitech_computing_lab_1794981896260.jpg',
    hodStaffProfileId: null,
    contactEmail: 'ai@hitech.ac.ke',
    officeLocation: 'AI & Applied Data Research Floor, Westlands Technology Park',
    campusName: 'Westlands Technology Park Campus',
    programmes: [
      {
        code: 'AIML-L6',
        title: 'Diploma in Artificial Intelligence & Machine Learning',
        level: 'Diploma',
        duration: '2 Years (6 Trimesters)',
        entryRequirements: 'KCSE Mean Grade C (Plain) with C in Mathematics or Physics',
        studyModes: ['Full-time', 'Part-time', 'Online'],
        examiningBody: 'HI-TECH Academic Board',
      },
      {
        code: 'DSB-01',
        title: 'Applied Data Analytics & Business Intelligence Intensive',
        level: 'Short Course',
        duration: '12 Weeks',
        entryRequirements: 'Open to graduates, analysts, and STEM diploma holders',
        studyModes: ['Evening', 'Weekend', 'Online'],
        examiningBody: 'HI-TECH Certification',
      },
    ],
    facilities: [
      'GPU-Accelerated Machine Learning Compute Cluster',
      'Kenya Open Data & Agritech Research Dataset Sandbox',
    ],
    learningOutcomes: [
      'Clean, model, and visualize large datasets using Python, Pandas, SQL, and Power BI.',
      'Train, evaluate, and responsibly deploy supervised and deep learning models.',
    ],
    careerOpportunities: [
      'Junior Machine Learning Engineer',
      'Business Intelligence & Data Analyst',
      'MLOps Systems Associate',
    ],
    announcements: [],
    faqs: [],
    featured: true,
    displayOrder: 6,
    showOnPublicWebsite: true,
    status: 'PUBLISHED',
    submittedAt: '2026-01-12T08:00:00.000Z',
    approvedAt: '2026-01-12T09:00:00.000Z',
    approvedById: 'usr-principal-001',
    approvedByName: 'Dr. Bernard K. Maina',
    publishedAt: '2026-01-12T09:30:00.000Z',
    archivedAt: null,
    updatedById: 'usr-comms-001',
    updatedByName: 'N. Muthoni',
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-02-01T10:00:00.000Z',
  },
  {
    id: 'wdept-languages',
    slug: 'languages-communication',
    code: 'LNG-COM',
    name: 'Languages & Communication',
    shortDescription:
      'Academic writing, corporate communication, French, German, Kiswahili, and public relations.',
    overview:
      'Empowering technical and business graduates with crisp workplace communication, multilingual proficiency, technical documentation mastery, and cross-cultural fluency for regional and international careers.',
    bannerImageUrl: '/src/assets/images/student_library_promo_1794587291004.jpg',
    hodStaffProfileId: null,
    contactEmail: 'languages@hitech.ac.ke',
    officeLocation: 'Learning Resource Wing, 1st Floor, Nairobi Main Campus',
    campusName: 'Nairobi Main Campus',
    programmes: [
      {
        code: 'BCOM-S1',
        title: 'Certificate in Corporate Communication & Public Speaking',
        level: 'Short Course',
        duration: '8 Weeks',
        entryRequirements: 'KCSE Certificate or working professionals',
        studyModes: ['Evening', 'Online'],
        examiningBody: 'HI-TECH Academic Board',
      },
      {
        code: 'LNG-DEFR',
        title: 'Foundational German & French for Technical Careers',
        level: 'Short Course',
        duration: '14 Weeks per Level (A1/A2)',
        entryRequirements: 'Open admission',
        studyModes: ['Evening', 'Weekend'],
        examiningBody: 'DELF / Goethe Aligned',
      },
    ],
    facilities: [
      'Interactive Audio-Visual Language Listening Studio',
      'Editorial & Technical Writing Clinic',
    ],
    learningOutcomes: [
      'Author clear technical manuals, grant proposals, and executive presentations.',
      'Hold structured workplace conversations in English, Kiswahili, French, or German.',
    ],
    careerOpportunities: [
      'Corporate Communications Officer',
      'Technical Documentation Specialist',
      'Multilingual Client Liaison',
    ],
    announcements: [],
    faqs: [],
    featured: false,
    displayOrder: 7,
    showOnPublicWebsite: true,
    status: 'PUBLISHED',
    submittedAt: '2026-01-12T08:00:00.000Z',
    approvedAt: '2026-01-12T09:00:00.000Z',
    approvedById: 'usr-principal-001',
    approvedByName: 'Dr. Bernard K. Maina',
    publishedAt: '2026-01-12T09:35:00.000Z',
    archivedAt: null,
    updatedById: 'usr-comms-001',
    updatedByName: 'N. Muthoni',
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-02-01T10:00:00.000Z',
  },
  {
    id: 'wdept-professional',
    slug: 'professional-certification',
    code: 'PRO-CERT',
    name: 'Professional Certification',
    shortDescription:
      'Vendor certifications in Cisco CCNA, AWS Cloud Practitioner, ICDL, Microsoft Azure, and CompTIA Security+.',
    overview:
      'Designed for career acceleration and employer upskilling, our Professional Certification Centre delivers bootcamps, exam vouchers, and lab-guided test readiness for global technology and finance credentials.',
    bannerImageUrl: '/src/assets/images/hitech_innovation_campus_1794981896251.jpg',
    hodStaffProfileId: null,
    contactEmail: 'certifications@hitech.ac.ke',
    officeLocation: 'Certification & CBT Testing Suite, Nairobi Main Campus',
    campusName: 'All Campuses',
    programmes: [
      {
        code: 'ICDL-26',
        title: 'International Certification of Digital Literacy (ICDL & Computer Packages)',
        level: 'Short Course',
        duration: '6 Weeks',
        entryRequirements: 'Open admission for school leavers and staff',
        studyModes: ['Full-time', 'Evening', 'Weekend'],
        examiningBody: 'ICDL / HI-TECH',
      },
      {
        code: 'CCNA-PRO',
        title: 'Cisco CCNA & Cloud Practitioner Dual Track',
        level: 'Professional',
        duration: '12 Weeks',
        entryRequirements: 'Basic IT knowledge or CICT student',
        studyModes: ['Evening', 'Weekend', 'Online'],
        examiningBody: 'Cisco / AWS Readiness',
      },
    ],
    facilities: [
      'Proctored Computer-Based Testing (CBT) Centre',
      'Live Cisco Routing & Cloud Lab Simulators',
    ],
    learningOutcomes: [
      'Pass international vendor exams on the first sitting with structured mock diagnostics.',
    ],
    careerOpportunities: [
      'Certified Network Associate',
      'Cloud Support Practitioner',
      'Digital Productivity Specialist',
    ],
    announcements: [],
    faqs: [],
    featured: false,
    displayOrder: 8,
    showOnPublicWebsite: true,
    status: 'PUBLISHED',
    submittedAt: '2026-01-12T08:00:00.000Z',
    approvedAt: '2026-01-12T09:00:00.000Z',
    approvedById: 'usr-principal-001',
    approvedByName: 'Dr. Bernard K. Maina',
    publishedAt: '2026-01-12T09:40:00.000Z',
    archivedAt: null,
    updatedById: 'usr-comms-001',
    updatedByName: 'N. Muthoni',
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-02-01T10:00:00.000Z',
  },
  {
    id: 'wdept-draft-health',
    slug: 'health-records-digital-health',
    code: 'HLT-INF',
    name: 'Health Records & Digital Health',
    shortDescription:
      'Draft curriculum for clinical health informatics, HL7/FHIR data systems, and hospital administration.',
    overview:
      'Currently undergoing TVET CDACC curriculum validation prior to public launch in the 2027 intake cycle.',
    bannerImageUrl: '/src/assets/images/hitech_innovation_campus_1794981896251.jpg',
    hodStaffProfileId: null,
    contactEmail: 'healthinformatics@hitech.ac.ke',
    officeLocation: 'Academic Planning Wing, Nairobi Main Campus',
    campusName: 'Nairobi Main Campus',
    programmes: [],
    facilities: [],
    learningOutcomes: [],
    careerOpportunities: [],
    announcements: [],
    faqs: [],
    featured: false,
    displayOrder: 9,
    showOnPublicWebsite: false,
    status: 'DRAFT',
    submittedAt: null,
    approvedAt: null,
    approvedById: null,
    approvedByName: null,
    publishedAt: null,
    archivedAt: null,
    updatedById: 'usr-comms-001',
    updatedByName: 'N. Muthoni',
    createdAt: '2026-02-12T08:00:00.000Z',
    updatedAt: '2026-02-12T08:00:00.000Z',
  },
];

export const SEED_WEBSITE_STAFF: WebsiteStaffProfileRecord[] = [
  {
    id: 'wstaff-principal-maina',
    slug: 'dr-bernard-k-maina',
    fullName: 'Dr. Bernard K. Maina',
    titlePrefix: 'Dr.',
    officialTitle: 'College Principal & Chief Executive',
    positionTitle: 'College Principal',
    designation: 'PhD (Information Systems), MBS',
    category: 'College leadership',
    primaryDepartmentId: null,
    secondaryDepartmentIds: ['wdept-ict'],
    photoUrl: '/src/assets/images/staff_principal_portrait_1795068915341.jpg',
    biography:
      'Dr. Bernard K. Maina leads HI-TECH College’s strategic academic expansion across Nairobi, Westlands, and Mombasa. With over 22 years in higher education governance and national TVET curriculum reform, he champions employer-aligned digital skills, TVETA quality assurance, and accessible career pathways for Kenyan youth.',
    academicQualifications: [
      'PhD in Information Systems Governance, University of Nairobi',
      'MSc in Software Engineering, Strathmore University',
      'BSc in Computer Science, JKUAT',
    ],
    professionalCertifications: [
      'Lead Assessor — TVETA Institutional Quality Standards',
      'Fellow, Kenya Institute of Management (FKIM)',
    ],
    specializations: ['Higher Education Governance', 'TVET Curriculum Strategy', 'Enterprise IT Policy'],
    subjectsTaught: ['Executive Seminar in Technology Leadership'],
    publicEmail: 'principal@hitech.ac.ke',
    officeLocation: 'Chancery Suite, 4th Floor, HI-TECH Academic Towers, Nairobi',
    officeHours: 'Tuesdays & Thursdays, 10:00 AM – 12:30 PM (by appointment)',
    linkedinUrl: 'https://linkedin.com/in/bernard-maina-hitech',
    featured: true,
    displayOrder: 1,
    showOnPublicWebsite: true,
    status: 'PUBLISHED',
    submittedAt: '2026-01-10T08:00:00.000Z',
    approvedAt: '2026-01-10T09:00:00.000Z',
    approvedById: 'usr-admin-001',
    approvedByName: 'Grace Nyambura',
    publishedAt: '2026-01-10T09:10:00.000Z',
    archivedAt: null,
    updatedById: 'usr-comms-001',
    updatedByName: 'N. Muthoni',
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-02-01T10:00:00.000Z',
    privatePhone: '+254 711 000 999',
    personalAddress: 'Confidential Executive Residence, Karen',
    employmentContractType: 'Permanent Executive Contract',
    salaryBandConfidential: 'JG-EXEC-1',
  },
  {
    id: 'wstaff-samuel-karanja',
    slug: 'prof-samuel-karanja',
    fullName: 'Dr. Samuel Karanja',
    titlePrefix: 'Dr.',
    officialTitle: 'Senior Advisor, Principal’s Office',
    positionTitle: 'Director of Institutional Planning',
    designation: 'PhD (Educational Technology)',
    category: "Principal's office",
    primaryDepartmentId: 'wdept-ai',
    secondaryDepartmentIds: [],
    photoUrl: '/src/assets/images/student_profile_portrait_1794587291385.jpg',
    biography:
      'Coordinates strategic industry partnerships, TVETA accreditation dossiers, and digital transformation initiatives directly within the Principal’s Office.',
    academicQualifications: ['PhD Educational Technology, Kenyatta University', 'MEd Curriculum Studies'],
    professionalCertifications: ['Certified Institutional Planner'],
    specializations: ['Academic Accreditation', 'Industry Partnerships', 'EdTech Strategy'],
    subjectsTaught: ['Research Methods & Academic Ethics'],
    publicEmail: 'planning@hitech.ac.ke',
    officeLocation: 'Principal’s Office Wing, Nairobi Main Campus',
    officeHours: 'Mon & Wed, 9:00 AM – 1:00 PM',
    linkedinUrl: null,
    featured: false,
    displayOrder: 2,
    showOnPublicWebsite: true,
    status: 'PUBLISHED',
    submittedAt: '2026-01-10T08:00:00.000Z',
    approvedAt: '2026-01-10T09:00:00.000Z',
    approvedById: 'usr-principal-001',
    approvedByName: 'Dr. Bernard K. Maina',
    publishedAt: '2026-01-10T09:15:00.000Z',
    archivedAt: null,
    updatedById: 'usr-comms-001',
    updatedByName: 'N. Muthoni',
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-02-01T10:00:00.000Z',
    privatePhone: '+254 711 000 888',
  },
  {
    id: 'wstaff-deputy-omondi',
    slug: 'dr-dennis-omondi-otieno',
    fullName: 'Dr. Dennis Omondi Otieno',
    titlePrefix: 'Dr.',
    officialTitle: 'Deputy Principal (Academic & Research Affairs)',
    positionTitle: 'Deputy Principal',
    designation: 'PhD (Applied Mathematics & Data Science)',
    category: 'Deputy Principal',
    primaryDepartmentId: 'wdept-ai',
    secondaryDepartmentIds: ['wdept-ict'],
    photoUrl: '/src/assets/images/staff_lecturer_engineering_1795068915515.jpg',
    biography:
      'Oversees teaching excellence, examination moderation, applied AI research hubs, and trimester workload scheduling across all HI-TECH College campuses.',
    academicQualifications: ['PhD Applied Mathematics, Maseno University', 'MSc Statistics'],
    professionalCertifications: ['Senior Fellow, Higher Education Teaching'],
    specializations: ['Statistical Modeling', 'Curriculum Quality', 'Academic Senate Chair'],
    subjectsTaught: ['Applied Linear Algebra for Machine Learning'],
    publicEmail: 'deputy.academics@hitech.ac.ke',
    officeLocation: 'Block A, 4th Floor, Nairobi Main Campus',
    officeHours: 'Mon – Fri, 2:00 PM – 4:00 PM',
    linkedinUrl: 'https://linkedin.com/in/dennis-otieno-hitech',
    featured: true,
    displayOrder: 3,
    showOnPublicWebsite: true,
    status: 'PUBLISHED',
    submittedAt: '2026-01-10T08:00:00.000Z',
    approvedAt: '2026-01-10T09:00:00.000Z',
    approvedById: 'usr-principal-001',
    approvedByName: 'Dr. Bernard K. Maina',
    publishedAt: '2026-01-10T09:20:00.000Z',
    archivedAt: null,
    updatedById: 'usr-comms-001',
    updatedByName: 'N. Muthoni',
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-02-01T10:00:00.000Z',
  },
  {
    id: 'wstaff-registrar-wanjiru',
    slug: 'dr-margaret-wanjiru-registrar',
    fullName: 'Dr. Margaret Wanjiru',
    titlePrefix: 'Dr.',
    officialTitle: 'Chief Academic Registrar',
    positionTitle: 'Academic Registrar',
    designation: 'PhD (Education Administration)',
    category: 'Registrar',
    primaryDepartmentId: null,
    secondaryDepartmentIds: ['wdept-business'],
    photoUrl: '/src/assets/images/staff_registrar_director_1795068915251.jpg',
    biography:
      'Custodian of official academic records, student admissions verification, trimester unit registration, graduation clearance, and official cryptographic transcript certification.',
    academicQualifications: ['PhD Education Administration, Moi University', 'MBA Strategic Management'],
    professionalCertifications: ['Member, Association of Commonwealth Registrars'],
    specializations: ['Academic Registry Governance', 'TVETA Compliance', 'Credential Authentication'],
    subjectsTaught: ['Institutional Governance & Records Compliance'],
    publicEmail: 'registrar@hitech.ac.ke',
    officeLocation: 'Academic Registry Desk, Ground Floor, Nairobi Main Campus',
    officeHours: 'Mon – Fri, 8:30 AM – 4:30 PM',
    linkedinUrl: 'https://linkedin.com/in/margaret-wanjiru-registrar',
    featured: true,
    displayOrder: 4,
    showOnPublicWebsite: true,
    status: 'PUBLISHED',
    submittedAt: '2026-01-10T08:00:00.000Z',
    approvedAt: '2026-01-10T09:00:00.000Z',
    approvedById: 'usr-principal-001',
    approvedByName: 'Dr. Bernard K. Maina',
    publishedAt: '2026-01-10T09:25:00.000Z',
    archivedAt: null,
    updatedById: 'usr-comms-001',
    updatedByName: 'N. Muthoni',
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-02-01T10:00:00.000Z',
  },
  {
    id: 'wstaff-njeri-kamau',
    slug: 'dr-njeri-kamau',
    fullName: 'Dr. Njeri Kamau',
    titlePrefix: 'Dr.',
    officialTitle: 'Head of Department — ICT & Computer Science',
    positionTitle: 'Head of Department',
    designation: 'PhD (Computer Science)',
    category: 'Heads of Departments',
    primaryDepartmentId: 'wdept-ict',
    secondaryDepartmentIds: ['wdept-ai'],
    photoUrl: '/src/assets/images/staff_hod_computing_1795068915093.jpg',
    biography:
      'Dr. Njeri Kamau leads the Department of ICT & Computer Science. Her teaching and applied research focus on distributed algorithms, cloud-native systems architecture, and scalable PostgreSQL database engineering.',
    academicQualifications: [
      'PhD Computer Science, University of Cape Town',
      'MSc Computer Science, University of Nairobi',
      'BSc Informatics, Moi University',
    ],
    professionalCertifications: ['AWS Certified Solutions Architect', 'CDACC Registered Assessor'],
    specializations: ['Distributed Systems', 'Algorithms & Data Structures', 'Database Architecture'],
    subjectsTaught: [
      'Software Architecture & Design (ICT 2101)',
      'Relational Databases & Cloud SQL (ICT 2104)',
    ],
    publicEmail: 'hod.ict@hitech.ac.ke',
    officeLocation: 'Block B, Room B204 — Computing & Innovation Wing',
    officeHours: 'Tue & Thu, 11:00 AM – 2:00 PM',
    linkedinUrl: 'https://linkedin.com/in/njeri-kamau-cs',
    featured: true,
    displayOrder: 5,
    showOnPublicWebsite: true,
    status: 'PUBLISHED',
    submittedAt: '2026-01-10T08:00:00.000Z',
    approvedAt: '2026-01-10T09:00:00.000Z',
    approvedById: 'usr-principal-001',
    approvedByName: 'Dr. Bernard K. Maina',
    publishedAt: '2026-01-10T09:30:00.000Z',
    archivedAt: null,
    updatedById: 'usr-comms-001',
    updatedByName: 'N. Muthoni',
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-02-01T10:00:00.000Z',
    privatePhone: '+254 722 998 111',
  },
  {
    id: 'wstaff-peter-kamau',
    slug: 'eng-peter-kamau-njoroge',
    fullName: 'Eng. Peter Kamau Njoroge',
    titlePrefix: 'Eng.',
    officialTitle: 'Senior Lecturer & Acting HOD — Engineering & Technical Studies',
    positionTitle: 'Senior Lecturer',
    designation: 'MEng (Electrical & Mechatronics), EBK Registered',
    category: 'Lecturers and trainers',
    primaryDepartmentId: 'wdept-engineering',
    secondaryDepartmentIds: ['wdept-ict'],
    photoUrl: '/src/assets/images/staff_lecturer_engineering_1795068915515.jpg',
    biography:
      'Licensed electrical and mechatronics engineer with 14 years of industrial automation, embedded microcontroller design, and TVET laboratory instruction experience.',
    academicQualifications: ['MSc Mechatronic Engineering, JKUAT', 'BSc Electrical Engineering'],
    professionalCertifications: ['Registered Graduate Engineer (EBK)', 'EPRA Solar T3 License'],
    specializations: ['Embedded Robotics', 'PLC Automation', 'Three-Phase Power Systems'],
    subjectsTaught: [
      'Mechatronics & Embedded Systems',
      'Industrial Electrical Installation',
      'Cisco Routing & Switching Essentials',
    ],
    publicEmail: 'pkamau@hitech.ac.ke',
    officeLocation: 'Engineering Block, Lab E102, Westlands Technology Park',
    officeHours: 'Mon & Wed, 2:00 PM – 4:30 PM',
    linkedinUrl: null,
    featured: true,
    displayOrder: 6,
    showOnPublicWebsite: true,
    status: 'PUBLISHED',
    submittedAt: '2026-01-10T08:00:00.000Z',
    approvedAt: '2026-01-10T09:00:00.000Z',
    approvedById: 'usr-principal-001',
    approvedByName: 'Dr. Bernard K. Maina',
    publishedAt: '2026-01-10T09:35:00.000Z',
    archivedAt: null,
    updatedById: 'usr-comms-001',
    updatedByName: 'N. Muthoni',
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-02-01T10:00:00.000Z',
  },
  {
    id: 'wstaff-grace-nyambura',
    slug: 'grace-nyambura-business',
    fullName: 'Grace Nyambura',
    titlePrefix: 'Ms.',
    officialTitle: 'Head of Department — Business & Management',
    positionTitle: 'Head of Department',
    designation: 'MBA (Strategic Management)',
    category: 'Heads of Departments',
    primaryDepartmentId: 'wdept-business',
    secondaryDepartmentIds: ['wdept-accounting'],
    photoUrl: '/src/assets/images/staff_registrar_director_1795068915251.jpg',
    biography:
      'Leads academic delivery for Business Management and Supply Chain programmes, mentoring cohorts on SME consultancy and operational finance.',
    academicQualifications: ['MBA Strategic Management, USIU-Africa', 'BCom Management'],
    professionalCertifications: ['KISM Certified Procurement Practitioner'],
    specializations: ['Strategic Planning', 'Supply Chain Logistics', 'Commercial Law'],
    subjectsTaught: ['Principles of Management', 'Operations & Supply Chain Strategy'],
    publicEmail: 'hod.business@hitech.ac.ke',
    officeLocation: 'Block A, 3rd Floor, Nairobi Main Campus',
    officeHours: 'Tue & Fri, 9:00 AM – 12:00 PM',
    linkedinUrl: null,
    featured: false,
    displayOrder: 7,
    showOnPublicWebsite: true,
    status: 'PUBLISHED',
    submittedAt: '2026-01-10T08:00:00.000Z',
    approvedAt: '2026-01-10T09:00:00.000Z',
    approvedById: 'usr-principal-001',
    approvedByName: 'Dr. Bernard K. Maina',
    publishedAt: '2026-01-10T09:40:00.000Z',
    archivedAt: null,
    updatedById: 'usr-comms-001',
    updatedByName: 'N. Muthoni',
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-02-01T10:00:00.000Z',
  },
  {
    id: 'wstaff-daniel-kiprop',
    slug: 'daniel-kiprop-cpa',
    fullName: 'CPA Daniel Kiprop',
    titlePrefix: 'CPA',
    officialTitle: 'Senior Finance Officer & KASNEB Lead Tutor',
    positionTitle: 'Finance Officer & Accounting Lead',
    designation: 'CPA(K), MSc (Finance)',
    category: 'Finance and administration',
    primaryDepartmentId: 'wdept-accounting',
    secondaryDepartmentIds: ['wdept-business'],
    photoUrl: '/src/assets/images/staff_principal_portrait_1795068915341.jpg',
    biography:
      'Registered Certified Public Accountant guiding HI-TECH College financial stewardship and lecturing in Financial Reporting and Corporate Taxation for KASNEB candidates.',
    academicQualifications: ['MSc Finance, University of Nairobi', 'BCom Accounting'],
    professionalCertifications: ['CPA (K) — ICPAK Member'],
    specializations: ['IFRS Financial Reporting', 'Kenya Tax Law', 'Tuition & Bursary Systems'],
    subjectsTaught: ['Financial Accounting (CPA Foundation)', 'Corporate Taxation'],
    publicEmail: 'finance@hitech.ac.ke',
    officeLocation: 'Finance & Bursar Wing, Ground Floor, Nairobi Main Campus',
    officeHours: 'Mon – Fri, 8:00 AM – 4:00 PM',
    linkedinUrl: null,
    featured: false,
    displayOrder: 8,
    showOnPublicWebsite: true,
    status: 'PUBLISHED',
    submittedAt: '2026-01-10T08:00:00.000Z',
    approvedAt: '2026-01-10T09:00:00.000Z',
    approvedById: 'usr-principal-001',
    approvedByName: 'Dr. Bernard K. Maina',
    publishedAt: '2026-01-10T09:45:00.000Z',
    archivedAt: null,
    updatedById: 'usr-comms-001',
    updatedByName: 'N. Muthoni',
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-02-01T10:00:00.000Z',
  },
  {
    id: 'wstaff-beatrice-mwangi',
    slug: 'beatrice-wanjiku-mwangi',
    fullName: 'Beatrice Wanjiku Mwangi',
    titlePrefix: 'Mrs.',
    officialTitle: 'Human Resources Officer',
    positionTitle: 'HR & Faculty Development Officer',
    designation: 'MSc (HRM), CHRP(K)',
    category: 'Human Resource',
    primaryDepartmentId: null,
    secondaryDepartmentIds: [],
    photoUrl: '/src/assets/images/staff_registrar_director_1795068915251.jpg',
    biography:
      'Manages faculty recruitment, continuous professional development, appraisal compliance, and workplace wellbeing policies across all campuses.',
    academicQualifications: ['MSc Human Resource Management, JKUAT'],
    professionalCertifications: ['CHRP(K) — IHRM Kenya Registered'],
    specializations: ['Academic Recruitment', 'Faculty Development', 'Employment Compliance'],
    subjectsTaught: [],
    publicEmail: 'hr@hitech.ac.ke',
    officeLocation: 'HR Suite, 2nd Floor, Nairobi Main Campus',
    officeHours: 'Mon – Fri, 9:00 AM – 4:00 PM',
    linkedinUrl: null,
    featured: false,
    displayOrder: 9,
    showOnPublicWebsite: true,
    status: 'PUBLISHED',
    submittedAt: '2026-01-10T08:00:00.000Z',
    approvedAt: '2026-01-10T09:00:00.000Z',
    approvedById: 'usr-principal-001',
    approvedByName: 'Dr. Bernard K. Maina',
    publishedAt: '2026-01-10T09:50:00.000Z',
    archivedAt: null,
    updatedById: 'usr-comms-001',
    updatedByName: 'N. Muthoni',
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-02-01T10:00:00.000Z',
  },
  {
    id: 'wstaff-rachel-achieng',
    slug: 'rachel-achieng-librarian',
    fullName: 'Rachel Achieng',
    titlePrefix: 'Ms.',
    officialTitle: 'Senior College Librarian',
    positionTitle: 'Head of Library & E-Resources',
    designation: 'MLIS (Information Science)',
    category: 'Library staff',
    primaryDepartmentId: 'wdept-languages',
    secondaryDepartmentIds: [],
    photoUrl: '/src/assets/images/staff_hod_computing_1795068915093.jpg',
    biography:
      'Curates print collections, academic journal subscriptions, Open Educational Resources (OER), and APA research citation workshops for HI-TECH learners.',
    academicQualifications: ['Master of Library & Information Science, Kenyatta University'],
    professionalCertifications: ['Kenya Library Association Registered Member'],
    specializations: ['Digital Repositories', 'Academic Referencing', 'Information Literacy'],
    subjectsTaught: ['Information Literacy & Research Skills'],
    publicEmail: 'library@hitech.ac.ke',
    officeLocation: 'Learning Resource Centre, 1st Floor, Nairobi Main Campus',
    officeHours: 'Mon – Sat, 8:00 AM – 6:00 PM',
    linkedinUrl: null,
    featured: false,
    displayOrder: 10,
    showOnPublicWebsite: true,
    status: 'PUBLISHED',
    submittedAt: '2026-01-10T08:00:00.000Z',
    approvedAt: '2026-01-10T09:00:00.000Z',
    approvedById: 'usr-principal-001',
    approvedByName: 'Dr. Bernard K. Maina',
    publishedAt: '2026-01-10T09:55:00.000Z',
    archivedAt: null,
    updatedById: 'usr-comms-001',
    updatedByName: 'N. Muthoni',
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-02-01T10:00:00.000Z',
  },
  {
    id: 'wstaff-kenneth-mutiso',
    slug: 'kenneth-mutiso-it-support',
    fullName: 'Kenneth Mutiso',
    titlePrefix: 'Mr.',
    officialTitle: 'Systems & Campus ICT Support Lead',
    positionTitle: 'ICT Systems & Lab Engineer',
    designation: 'BSc (IT), CCNA, MCSA',
    category: 'ICT and technical support',
    primaryDepartmentId: 'wdept-professional',
    secondaryDepartmentIds: ['wdept-ict'],
    photoUrl: '/src/assets/images/student_profile_portrait_1794587291385.jpg',
    biography:
      'Ensures 99.9% lab readiness across 38 computer studios, campus Wi-Fi infrastructure, CBT testing workstations, and student portal technical onboarding.',
    academicQualifications: ['BSc Information Technology, Multimedia University'],
    professionalCertifications: ['Cisco CCNA', 'CompTIA Network+'],
    specializations: ['Linux Administration', 'CBT Network Readiness', 'Help Desk Engineering'],
    subjectsTaught: ['Cisco Networking Lab Practicum'],
    publicEmail: 'itsupport@hitech.ac.ke',
    officeLocation: 'ICT Help Desk, Ground Floor, Block B',
    officeHours: 'Mon – Fri, 7:30 AM – 5:00 PM',
    linkedinUrl: null,
    featured: false,
    displayOrder: 11,
    showOnPublicWebsite: true,
    status: 'PUBLISHED',
    submittedAt: '2026-01-10T08:00:00.000Z',
    approvedAt: '2026-01-10T09:00:00.000Z',
    approvedById: 'usr-principal-001',
    approvedByName: 'Dr. Bernard K. Maina',
    publishedAt: '2026-01-10T10:00:00.000Z',
    archivedAt: null,
    updatedById: 'usr-comms-001',
    updatedByName: 'N. Muthoni',
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-02-01T10:00:00.000Z',
  },
  {
    id: 'wstaff-lucy-wambui',
    slug: 'lucy-wambui-student-affairs',
    fullName: 'Lucy Wambui',
    titlePrefix: 'Ms.',
    officialTitle: 'Dean of Student Affairs & Welfare',
    positionTitle: 'Dean of Students',
    designation: 'MA (Counselling Psychology)',
    category: 'Student affairs and welfare',
    primaryDepartmentId: 'wdept-hospitality',
    secondaryDepartmentIds: [],
    photoUrl: '/src/assets/images/staff_registrar_director_1795068915251.jpg',
    biography:
      'Champions student wellness, hostel safety, student representative council (SRC) mentorship, career guidance, and alumni transition support.',
    academicQualifications: ['MA Counselling Psychology, Daystar University'],
    professionalCertifications: ['Registered Counsellor — KCPA'],
    specializations: ['Student Mentorship', 'Career Readiness', 'Campus Clubs & Governance'],
    subjectsTaught: ['Life Skills & Career Ethics'],
    publicEmail: 'studentaffairs@hitech.ac.ke',
    officeLocation: 'Student Welfare Centre, Ground Floor',
    officeHours: 'Mon – Fri, 8:30 AM – 5:00 PM',
    linkedinUrl: null,
    featured: false,
    displayOrder: 12,
    showOnPublicWebsite: true,
    status: 'PUBLISHED',
    submittedAt: '2026-01-10T08:00:00.000Z',
    approvedAt: '2026-01-10T09:00:00.000Z',
    approvedById: 'usr-principal-001',
    approvedByName: 'Dr. Bernard K. Maina',
    publishedAt: '2026-01-10T10:05:00.000Z',
    archivedAt: null,
    updatedById: 'usr-comms-001',
    updatedByName: 'N. Muthoni',
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-02-01T10:00:00.000Z',
  },
  {
    id: 'wstaff-alice-mutua',
    slug: 'alice-mutua-admissions',
    fullName: 'Alice Mutua',
    titlePrefix: 'Ms.',
    officialTitle: 'Senior Admissions & Outreach Officer',
    positionTitle: 'Head of Admissions & Marketing',
    designation: 'BA (Communication & PR)',
    category: 'Admissions and marketing',
    primaryDepartmentId: 'wdept-languages',
    secondaryDepartmentIds: [],
    photoUrl: '/src/assets/images/staff_hod_computing_1795068915093.jpg',
    biography:
      'Guides prospective students, parents, and career teachers through programme placement, KUCCPS transfers, intake timelines, and scholarship enquiries.',
    academicQualifications: ['BA Public Relations & Corporate Communication'],
    professionalCertifications: ['PRSK Accredited Practitioner'],
    specializations: ['Prospective Student Advising', 'KUCCPS Placement Support', 'Open Days'],
    subjectsTaught: [],
    publicEmail: 'admissions@hitech.ac.ke',
    officeLocation: 'Admissions Lounge, Ground Floor, Nairobi Main Campus',
    officeHours: 'Mon – Sat, 8:00 AM – 5:00 PM',
    linkedinUrl: null,
    featured: false,
    displayOrder: 13,
    showOnPublicWebsite: true,
    status: 'PUBLISHED',
    submittedAt: '2026-01-10T08:00:00.000Z',
    approvedAt: '2026-01-10T09:00:00.000Z',
    approvedById: 'usr-principal-001',
    approvedByName: 'Dr. Bernard K. Maina',
    publishedAt: '2026-01-10T10:10:00.000Z',
    archivedAt: null,
    updatedById: 'usr-comms-001',
    updatedByName: 'N. Muthoni',
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-02-01T10:00:00.000Z',
  },
  {
    id: 'wstaff-charles-mwenda',
    slug: 'charles-mwenda-qa',
    fullName: 'Charles Mwenda',
    titlePrefix: 'Mr.',
    officialTitle: 'Quality Assurance & TVETA Standards Officer',
    positionTitle: 'Quality Assurance Lead',
    designation: 'MSc (Quality Management)',
    category: 'Quality assurance',
    primaryDepartmentId: null,
    secondaryDepartmentIds: ['wdept-engineering'],
    photoUrl: '/src/assets/images/staff_lecturer_engineering_1795068915515.jpg',
    biography:
      'Maintains ISO 9001 and TVETA internal quality audit frameworks, trainer accreditation verification, and continual academic improvement cycles.',
    academicQualifications: ['MSc Quality & Productivity Management'],
    professionalCertifications: ['ISO 9001:2015 Lead Auditor'],
    specializations: ['TVETA Audit Compliance', 'Teaching Evaluation', 'ISO Standards'],
    subjectsTaught: [],
    publicEmail: 'qa@hitech.ac.ke',
    officeLocation: 'Quality & Standards Suite, 3rd Floor',
    officeHours: 'Mon – Fri, 9:00 AM – 4:00 PM',
    linkedinUrl: null,
    featured: false,
    displayOrder: 14,
    showOnPublicWebsite: true,
    status: 'PUBLISHED',
    submittedAt: '2026-01-10T08:00:00.000Z',
    approvedAt: '2026-01-10T09:00:00.000Z',
    approvedById: 'usr-principal-001',
    approvedByName: 'Dr. Bernard K. Maina',
    publishedAt: '2026-01-10T10:15:00.000Z',
    archivedAt: null,
    updatedById: 'usr-comms-001',
    updatedByName: 'N. Muthoni',
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-02-01T10:00:00.000Z',
  },
  {
    id: 'wstaff-felix-kipkemoi',
    slug: 'felix-kipkemoi-exams',
    fullName: 'Felix Kipkemoi',
    titlePrefix: 'Mr.',
    officialTitle: 'Chief Examinations & Certification Officer',
    positionTitle: 'Examinations Coordinator',
    designation: 'BEd (Science), Certified CBT Administrator',
    category: 'Examination and certification office',
    primaryDepartmentId: 'wdept-professional',
    secondaryDepartmentIds: [],
    photoUrl: '/src/assets/images/staff_principal_portrait_1795068915341.jpg',
    biography:
      'Coordinates KNEC (Centre 2040182), TVET CDACC, KASNEB, and ICDL examination scheduling, external moderation, and secure certificate issuance.',
    academicQualifications: ['BEd Science, Egerton University'],
    professionalCertifications: ['CDACC Assessment Centre Manager'],
    specializations: ['KNEC & CDACC Assessment Logistics', 'CBT Integrity', 'Certificate Security'],
    subjectsTaught: [],
    publicEmail: 'exams@hitech.ac.ke',
    officeLocation: 'Examinations Vault & Office, Block A',
    officeHours: 'Mon – Fri, 8:00 AM – 4:30 PM',
    linkedinUrl: null,
    featured: false,
    displayOrder: 15,
    showOnPublicWebsite: true,
    status: 'PUBLISHED',
    submittedAt: '2026-01-10T08:00:00.000Z',
    approvedAt: '2026-01-10T09:00:00.000Z',
    approvedById: 'usr-principal-001',
    approvedByName: 'Dr. Bernard K. Maina',
    publishedAt: '2026-01-10T10:20:00.000Z',
    archivedAt: null,
    updatedById: 'usr-comms-001',
    updatedByName: 'N. Muthoni',
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-02-01T10:00:00.000Z',
  },
  {
    id: 'wstaff-joseph-njuguna',
    slug: 'joseph-njuguna-facilities',
    fullName: 'Joseph Njuguna',
    titlePrefix: 'Mr.',
    officialTitle: 'Campus Facilities, Fleet & Maintenance Supervisor',
    positionTitle: 'Estates & Support Supervisor',
    designation: 'Higher Diploma in Building & Fleet Operations',
    category: 'Support and maintenance staff',
    primaryDepartmentId: null,
    secondaryDepartmentIds: [],
    photoUrl: '/src/assets/images/student_profile_portrait_1794587291385.jpg',
    biography:
      'Leads preventative estates maintenance, campus accessibility infrastructure, clean water/power continuity, and inter-campus student shuttle logistics.',
    academicQualifications: ['Higher National Diploma in Facilities Operations'],
    professionalCertifications: ['OSHA Workplace Safety Certified'],
    specializations: ['Facilities Maintenance', 'Campus Fleet Safety', 'Green Energy Backup'],
    subjectsTaught: [],
    publicEmail: 'facilities@hitech.ac.ke',
    officeLocation: 'Estates & Transport Office, Ground Floor',
    officeHours: 'Mon – Fri, 7:30 AM – 4:30 PM',
    linkedinUrl: null,
    featured: false,
    displayOrder: 16,
    showOnPublicWebsite: true,
    status: 'PUBLISHED',
    submittedAt: '2026-01-10T08:00:00.000Z',
    approvedAt: '2026-01-10T09:00:00.000Z',
    approvedById: 'usr-principal-001',
    approvedByName: 'Dr. Bernard K. Maina',
    publishedAt: '2026-01-10T10:25:00.000Z',
    archivedAt: null,
    updatedById: 'usr-comms-001',
    updatedByName: 'N. Muthoni',
    createdAt: '2026-01-10T08:00:00.000Z',
    updatedAt: '2026-02-01T10:00:00.000Z',
  },
  // Non-published internal CMS workflow entries (must NEVER appear on /api/public/staff)
  {
    id: 'wstaff-pending-lecturer',
    slug: 'ms-brenda-atieno-ai',
    fullName: 'Ms. Brenda Atieno',
    titlePrefix: 'Ms.',
    officialTitle: 'Assistant Lecturer in Applied Data Analytics',
    positionTitle: 'Assistant Lecturer',
    designation: 'MSc (Data Science)',
    category: 'Lecturers and trainers',
    primaryDepartmentId: 'wdept-ai',
    secondaryDepartmentIds: [],
    photoUrl: '/src/assets/images/staff_hod_computing_1795068915093.jpg',
    biography: 'Specializes in agricultural predictive analytics and Python visualization workflows.',
    academicQualifications: ['MSc Data Science, Strathmore University'],
    professionalCertifications: ['Microsoft Certified Data Analyst'],
    specializations: ['Data Visualization', 'Python ETL'],
    subjectsTaught: ['Business Intelligence Foundations'],
    publicEmail: 'batieno@hitech.ac.ke',
    officeLocation: 'Westlands Technology Park, Lab W3',
    officeHours: 'Mon & Thu, 1:00 PM – 3:00 PM',
    linkedinUrl: null,
    featured: false,
    displayOrder: 17,
    showOnPublicWebsite: true,
    status: 'PENDING_APPROVAL',
    submittedAt: '2026-02-14T11:00:00.000Z',
    approvedAt: null,
    approvedById: null,
    approvedByName: null,
    publishedAt: null,
    archivedAt: null,
    updatedById: 'usr-comms-001',
    updatedByName: 'N. Muthoni',
    createdAt: '2026-02-14T10:00:00.000Z',
    updatedAt: '2026-02-14T11:00:00.000Z',
    privatePhone: '+254 700 444 555',
    personalAddress: 'Confidential Private Address',
    salaryBandConfidential: 'JG-FAC-4',
  },
  {
    id: 'wstaff-draft-advisor',
    slug: 'mr-kevin-rotich-draft',
    fullName: 'Mr. Kevin Rotich',
    titlePrefix: 'Mr.',
    officialTitle: 'Industry Attachment Liaison (Draft Profile)',
    positionTitle: 'Placement Coordinator',
    designation: 'BCom (HRM)',
    category: 'Admissions and marketing',
    primaryDepartmentId: 'wdept-business',
    secondaryDepartmentIds: [],
    photoUrl: null,
    biography: 'Draft biography pending HR sign-off.',
    academicQualifications: ['BCom Human Resources'],
    professionalCertifications: [],
    specializations: ['Internship Placement'],
    subjectsTaught: [],
    publicEmail: 'placements@hitech.ac.ke',
    officeLocation: 'Career Services Desk',
    officeHours: null,
    linkedinUrl: null,
    featured: false,
    displayOrder: 18,
    showOnPublicWebsite: false,
    status: 'DRAFT',
    submittedAt: null,
    approvedAt: null,
    approvedById: null,
    approvedByName: null,
    publishedAt: null,
    archivedAt: null,
    updatedById: 'usr-hr-primary',
    updatedByName: 'Beatrice Wanjiku Mwangi',
    createdAt: '2026-02-15T09:00:00.000Z',
    updatedAt: '2026-02-15T09:00:00.000Z',
    privatePhone: '+254 799 222 111',
  },
];

export const SEED_DEPARTMENT_ASSIGNMENTS: DepartmentStaffAssignmentRecord[] = [
  {
    id: 'dsa-1',
    departmentId: 'wdept-ict',
    staffProfileId: 'wstaff-njeri-kamau',
    isHod: true,
    roleInDepartment: 'Head of Department',
    isPrimaryDepartment: true,
    displayOrder: 1,
    assignedById: 'usr-principal-001',
    assignedAt: '2026-01-10T09:00:00.000Z',
  },
  {
    id: 'dsa-2',
    departmentId: 'wdept-ict',
    staffProfileId: 'wstaff-peter-kamau',
    isHod: false,
    roleInDepartment: 'Networking & Systems Lecturer',
    isPrimaryDepartment: false,
    displayOrder: 2,
    assignedById: 'usr-principal-001',
    assignedAt: '2026-01-10T09:05:00.000Z',
  },
  {
    id: 'dsa-3',
    departmentId: 'wdept-ict',
    staffProfileId: 'wstaff-kenneth-mutiso',
    isHod: false,
    roleInDepartment: 'Laboratory & CBT Technical Lead',
    isPrimaryDepartment: false,
    displayOrder: 3,
    assignedById: 'usr-principal-001',
    assignedAt: '2026-01-10T09:10:00.000Z',
  },
  {
    id: 'dsa-4',
    departmentId: 'wdept-business',
    staffProfileId: 'wstaff-grace-nyambura',
    isHod: true,
    roleInDepartment: 'Head of Department',
    isPrimaryDepartment: true,
    displayOrder: 1,
    assignedById: 'usr-principal-001',
    assignedAt: '2026-01-10T09:15:00.000Z',
  },
  {
    id: 'dsa-5',
    departmentId: 'wdept-accounting',
    staffProfileId: 'wstaff-daniel-kiprop',
    isHod: true,
    roleInDepartment: 'Lead CPA Tutor & Bursar',
    isPrimaryDepartment: true,
    displayOrder: 1,
    assignedById: 'usr-principal-001',
    assignedAt: '2026-01-10T09:20:00.000Z',
  },
  {
    id: 'dsa-6',
    departmentId: 'wdept-engineering',
    staffProfileId: 'wstaff-peter-kamau',
    isHod: true,
    roleInDepartment: 'Head of Engineering Workshops',
    isPrimaryDepartment: true,
    displayOrder: 1,
    assignedById: 'usr-principal-001',
    assignedAt: '2026-01-10T09:25:00.000Z',
  },
  {
    id: 'dsa-7',
    departmentId: 'wdept-ai',
    staffProfileId: 'wstaff-deputy-omondi',
    isHod: false,
    roleInDepartment: 'Academic Director & ML Advisor',
    isPrimaryDepartment: true,
    displayOrder: 1,
    assignedById: 'usr-principal-001',
    assignedAt: '2026-01-10T09:30:00.000Z',
  },
];

export const SEED_WEBSITE_AUDIT_LOGS: WebsiteAuditLogRecord[] = [
  {
    id: 'waud-1',
    entityType: 'DEPARTMENT',
    entityId: 'wdept-ict',
    entityLabel: 'ICT & Computer Science',
    action: 'DEPARTMENT_PUBLISHED',
    actorId: 'usr-principal-001',
    actorName: 'Dr. Bernard K. Maina',
    actorRole: 'PRINCIPAL',
    detail: 'Approved and published public department showcase and HOD attribution for ICT & Computer Science.',
    createdAt: '2026-01-12T09:05:00.000Z',
  },
  {
    id: 'waud-2',
    entityType: 'STAFF_PROFILE',
    entityId: 'wstaff-pending-lecturer',
    entityLabel: 'Ms. Brenda Atieno',
    action: 'STAFF_SUBMITTED_FOR_APPROVAL',
    actorId: 'usr-comms-001',
    actorName: 'N. Muthoni',
    actorRole: 'COMMUNICATIONS_OFFICER',
    detail: 'Submitted new faculty public profile for Principal/Registrar verification before publishing.',
    createdAt: '2026-02-14T11:00:00.000Z',
  },
];

export const SEED_ADMISSION_APPLICATIONS: AdmissionApplicationRecord[] = [
  {
    id: 'adm-app-1',
    applicationNumber: 'APP-2026-0104',
    applicantName: 'Faith Wanjiru Mwangi',
    firstName: 'Faith',
    lastName: 'Mwangi',
    email: 'fmwangi@applicant.hitech.ac.ke',
    phone: '+254 712 456 890',
    nationalIdOrIndex: 'KCSE-2025-882190',
    programmeName: 'Diploma in Information Communication Technology (DICT)',
    departmentName: 'ICT & Computer Science',
    campusName: 'Nairobi Main Campus',
    intakeName: 'September 2026 Intake',
    studyMode: 'Full-time',
    meanGrade: 'B-',
    status: 'UNDER_REVIEW',
    missingDocumentsNote: null,
    documents: [
      { name: 'KCSE Result Slip', status: 'VERIFIED' },
      { name: 'National ID Copy', status: 'VERIFIED' },
      { name: 'Passport Photo', status: 'PENDING' },
    ],
    offerLetterRef: null,
    submittedAt: '2026-02-10T09:15:00.000Z',
    updatedAt: '2026-02-10T09:15:00.000Z',
  },
  {
    id: 'adm-app-2',
    applicationNumber: 'APP-2026-0105',
    applicantName: 'Mercy Chelangat Too',
    firstName: 'Mercy',
    lastName: 'Too',
    email: 'mchelangat@applicant.hitech.ac.ke',
    phone: '+254 723 889 900',
    nationalIdOrIndex: 'KCSE-2025-441092',
    programmeName: 'Diploma in Artificial Intelligence & Machine Learning',
    departmentName: 'Artificial Intelligence & Data Science',
    campusName: 'Westlands Technology Park Campus',
    intakeName: 'September 2026 Intake',
    studyMode: 'Full-time',
    meanGrade: 'B+',
    status: 'OFFER_SENT',
    missingDocumentsNote: null,
    documents: [
      { name: 'KCSE Result Slip', status: 'VERIFIED' },
      { name: 'National ID Copy', status: 'VERIFIED' },
      { name: 'Passport Photo', status: 'VERIFIED' },
    ],
    offerLetterRef: 'HCA/OFR/2026/0018',
    offerIssuedAt: '2026-02-12T10:30:00.000Z',
    reviewedByName: 'Alice Mutua',
    approvedByName: 'H. Oduor',
    submittedAt: '2026-02-08T14:20:00.000Z',
    updatedAt: '2026-02-12T10:30:00.000Z',
  },
  {
    id: 'adm-app-3',
    applicationNumber: 'APP-2026-0106',
    applicantName: 'Kevin Ochieng Odhiambo',
    firstName: 'Kevin',
    lastName: 'Odhiambo',
    email: 'kochieng@applicant.hitech.ac.ke',
    phone: '+254 734 119 452',
    nationalIdOrIndex: 'KCSE-2025-667213',
    programmeName: 'Diploma in Business Management',
    departmentName: 'Business & Management',
    campusName: 'Nairobi Main Campus',
    intakeName: 'May 2026 Intake',
    studyMode: 'Evening',
    meanGrade: 'C+',
    status: 'OFFER_ACCEPTED',
    missingDocumentsNote: null,
    documents: [
      { name: 'KCSE Result Slip', status: 'VERIFIED' },
      { name: 'National ID Copy', status: 'VERIFIED' },
      { name: 'Passport Photo', status: 'VERIFIED' },
    ],
    offerLetterRef: 'HCA/OFR/2026/0019',
    offerIssuedAt: '2026-02-11T09:00:00.000Z',
    acceptedAt: '2026-02-14T13:15:00.000Z',
    reviewedByName: 'Alice Mutua',
    approvedByName: 'H. Oduor',
    submittedAt: '2026-02-07T08:40:00.000Z',
    updatedAt: '2026-02-14T13:15:00.000Z',
  },
  {
    id: 'adm-app-4',
    applicationNumber: 'APP-2026-0107',
    applicantName: 'Amina Hassan Abdullahi',
    firstName: 'Amina',
    lastName: 'Abdullahi',
    email: 'ahassan@applicant.hitech.ac.ke',
    phone: '+254 720 654 321',
    nationalIdOrIndex: 'KCSE-2024-319044',
    programmeName: 'Certified Public Accountants (CPA)',
    departmentName: 'Accounting & Finance',
    campusName: 'Mombasa Coastal Campus',
    intakeName: 'May 2026 Intake',
    studyMode: 'Full-time',
    meanGrade: 'B',
    status: 'DOCUMENTS_REQUIRED',
    missingDocumentsNote: 'Please upload a clearer certified copy of your KCSE certificate or National ID.',
    documents: [
      { name: 'KCSE Result Slip', status: 'MISSING' },
      { name: 'National ID Copy', status: 'VERIFIED' },
      { name: 'Passport Photo', status: 'VERIFIED' },
    ],
    offerLetterRef: null,
    reviewedByName: 'Alice Mutua',
    submittedAt: '2026-02-13T16:00:00.000Z',
    updatedAt: '2026-02-14T10:10:00.000Z',
  },
];
```


---

## `server/modules/website/website.service.ts`

```typescript
import crypto from 'node:crypto';
import { getDb, saveDb } from '../../data/store.ts';
import type { AuthenticatedSessionUser } from '../../middleware/auth.ts';
import {
  WEBSITE_STAFF_CATEGORIES,
  type DepartmentStaffAssignmentRecord,
  type WebsiteAuditLogRecord,
  type WebsiteContentStatus,
  type WebsiteDepartmentRecord,
  type WebsiteStaffCategory,
  type WebsiteStaffProfileRecord,
} from './website.types.ts';

function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || `item-${Date.now()}`;
}

function makeUniqueSlug(base: string, existingSlugs: Set<string>): string {
  const clean = slugify(base);
  if (!existingSlugs.has(clean)) return clean;
  let idx = 2;
  while (existingSlugs.has(`${clean}-${idx}`)) idx += 1;
  return `${clean}-${idx}`;
}

function escapeCsvCell(raw: string | null | undefined): string {
  const value = String(raw ?? '');
  const trimmed = value.replace(/\r?\n/g, ' ').trim();
  const safe = /^[=+\-@\t\r]/.test(trimmed) ? `'${trimmed}` : trimmed;
  return `"${safe.replace(/"/g, '""')}"`;
}

function appendWebsiteAudit(
  actor: Pick<AuthenticatedSessionUser, 'id' | 'fullName' | 'role'>,
  entry: Omit<WebsiteAuditLogRecord, 'id' | 'actorId' | 'actorName' | 'actorRole' | 'createdAt'>
): void {
  const db = getDb();
  db.websiteAuditLogs.unshift({
    id: `waud-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    ...entry,
    actorId: actor.id,
    actorName: actor.fullName,
    actorRole: actor.role,
    createdAt: new Date().toISOString(),
  });
  if (db.websiteAuditLogs.length > 200) {
    db.websiteAuditLogs.length = 200;
  }
}

export interface PublicStaffSummary {
  id: string;
  slug: string;
  fullName: string;
  titlePrefix: string | null;
  officialTitle: string;
  positionTitle: string;
  designation: string;
  category: WebsiteStaffCategory;
  photoUrl: string | null;
  publicEmail: string | null;
  officeLocation: string | null;
  featured: boolean;
  displayOrder: number;
  departments: {
    id: string;
    slug: string;
    name: string;
    isHod: boolean;
    roleInDepartment: string;
  }[];
}

export interface PublicStaffProfileDetail extends PublicStaffSummary {
  biography: string;
  academicQualifications: string[];
  professionalCertifications: string[];
  specializations: string[];
  subjectsTaught: string[];
  officeHours: string | null;
  linkedinUrl: string | null;
  seoTitle?: string;
  seoDescription?: string;
}

export interface PublicDepartmentSummary {
  id: string;
  slug: string;
  code: string;
  name: string;
  shortDescription: string;
  bannerImageUrl: string | null;
  contactEmail: string | null;
  officeLocation: string | null;
  campusName: string;
  featured: boolean;
  displayOrder: number;
  programmeCount: number;
  staffCount: number;
  hod: {
    id: string;
    slug: string;
    fullName: string;
    officialTitle: string;
    photoUrl: string | null;
  } | null;
}

export interface PublicDepartmentDetail extends PublicDepartmentSummary {
  overview: string;
  programmes: WebsiteDepartmentRecord['programmes'];
  facilities: string[];
  learningOutcomes: string[];
  careerOpportunities: string[];
  announcements: WebsiteDepartmentRecord['announcements'];
  faqs: WebsiteDepartmentRecord['faqs'];
  staffMembers: PublicStaffSummary[];
  seoTitle?: string;
  seoDescription?: string;
}

function isPubliclyVisible(rec: { status: WebsiteContentStatus; showOnPublicWebsite: boolean }): boolean {
  return rec.status === 'PUBLISHED' && rec.showOnPublicWebsite === true;
}

function resolveStaffDepartmentsForPublic(
  staff: WebsiteStaffProfileRecord,
  publishedDepartmentsById: Map<string, WebsiteDepartmentRecord>,
  assignments: DepartmentStaffAssignmentRecord[]
) {
  const result: {
    id: string;
    slug: string;
    name: string;
    isHod: boolean;
    roleInDepartment: string;
  }[] = [];
  const seen = new Set<string>();

  for (const a of assignments) {
    if (a.staffProfileId !== staff.id) continue;
    const dept = publishedDepartmentsById.get(a.departmentId);
    if (!dept || seen.has(dept.id)) continue;
    seen.add(dept.id);
    result.push({
      id: dept.id,
      slug: dept.slug,
      name: dept.name,
      isHod: a.isHod || dept.hodStaffProfileId === staff.id,
      roleInDepartment: a.roleInDepartment || staff.positionTitle,
    });
  }

  const fallbackIds = [
    ...(staff.primaryDepartmentId ? [staff.primaryDepartmentId] : []),
    ...staff.secondaryDepartmentIds,
  ];
  for (const deptId of fallbackIds) {
    const dept = publishedDepartmentsById.get(deptId);
    if (!dept || seen.has(dept.id)) continue;
    seen.add(dept.id);
    result.push({
      id: dept.id,
      slug: dept.slug,
      name: dept.name,
      isHod: dept.hodStaffProfileId === staff.id,
      roleInDepartment: dept.hodStaffProfileId === staff.id ? 'Head of Department' : staff.positionTitle,
    });
  }

  return result;
}

function toPublicStaffSummary(
  staff: WebsiteStaffProfileRecord,
  publishedDepartmentsById: Map<string, WebsiteDepartmentRecord>,
  assignments: DepartmentStaffAssignmentRecord[]
): PublicStaffSummary {
  // Explicit allowlist projection: never copies phone, personalAddress, salary, or audit fields
  return {
    id: staff.id,
    slug: staff.slug,
    fullName: staff.fullName,
    titlePrefix: staff.titlePrefix,
    officialTitle: staff.officialTitle,
    positionTitle: staff.positionTitle,
    designation: staff.designation,
    category: staff.category,
    photoUrl: staff.photoUrl,
    publicEmail: staff.publicEmail,
    officeLocation: staff.officeLocation,
    featured: staff.featured,
    displayOrder: staff.displayOrder,
    departments: resolveStaffDepartmentsForPublic(staff, publishedDepartmentsById, assignments),
  };
}

function toPublicStaffDetail(
  staff: WebsiteStaffProfileRecord,
  publishedDepartmentsById: Map<string, WebsiteDepartmentRecord>,
  assignments: DepartmentStaffAssignmentRecord[]
): PublicStaffProfileDetail {
  return {
    ...toPublicStaffSummary(staff, publishedDepartmentsById, assignments),
    biography: staff.biography,
    academicQualifications: [...staff.academicQualifications],
    professionalCertifications: [...staff.professionalCertifications],
    specializations: [...staff.specializations],
    subjectsTaught: [...staff.subjectsTaught],
    officeHours: staff.officeHours,
    linkedinUrl: staff.linkedinUrl,
    seoTitle: staff.seoTitle ?? `${staff.fullName} — ${staff.officialTitle} | HI-TECH College`,
    seoDescription: staff.seoDescription ?? staff.biography.slice(0, 155),
  };
}

export const websiteService = {
  // =========================================================================
  // PUBLIC READ-ONLY ENDPOINTS (STRICTLY PUBLISHED & PUBLIC-SAFE PROJECTION)
  // =========================================================================
  listPublicStaff(params: {
    q?: string;
    category?: string;
    departmentId?: string;
    page?: number;
    pageSize?: number;
  }) {
    const db = getDb();
    const publishedDepts = db.websiteDepartments.filter(isPubliclyVisible);
    const deptById = new Map(publishedDepts.map((d) => [d.id, d]));

    const publishedStaff = db.websiteStaffProfiles
      .filter(isPubliclyVisible)
      .map((s) => toPublicStaffSummary(s, deptById, db.departmentStaffAssignments));

    const q = (params.q ?? '').trim().toLowerCase();
    const category = (params.category ?? '').trim();
    const departmentId = (params.departmentId ?? '').trim();

    const filtered = publishedStaff
      .filter((s) => {
        if (category && category !== 'ALL' && s.category !== category) return false;
        if (
          departmentId &&
          departmentId !== 'ALL' &&
          !s.departments.some((d) => d.id === departmentId || d.slug === departmentId)
        ) {
          return false;
        }
        if (q) {
          const hay = `${s.fullName} ${s.officialTitle} ${s.positionTitle} ${s.designation} ${s.category} ${s.departments.map((d) => d.name).join(' ')}`.toLowerCase();
          return hay.includes(q);
        }
        return true;
      })
      .sort((a, b) => {
        if (a.featured !== b.featured) return a.featured ? -1 : 1;
        return a.displayOrder - b.displayOrder || a.fullName.localeCompare(b.fullName);
      });

    const page = Math.max(1, Number(params.page ?? 1) || 1);
    const pageSize = Math.min(50, Math.max(1, Number(params.pageSize ?? 12) || 12));
    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    const items = filtered.slice((page - 1) * pageSize, page * pageSize);

    return {
      items,
      total,
      page,
      pageSize,
      totalPages,
      categories: [...WEBSITE_STAFF_CATEGORIES],
      departments: publishedDepts
        .slice()
        .sort((a, b) => a.displayOrder - b.displayOrder)
        .map((d) => ({ id: d.id, slug: d.slug, name: d.name })),
    };
  },

  getPublicStaffBySlug(slug: string): PublicStaffProfileDetail | null {
    const db = getDb();
    const publishedDepts = db.websiteDepartments.filter(isPubliclyVisible);
    const deptById = new Map(publishedDepts.map((d) => [d.id, d]));

    const staff = db.websiteStaffProfiles.find((s) => s.slug === slug && isPubliclyVisible(s));
    if (!staff) return null;

    return toPublicStaffDetail(staff, deptById, db.departmentStaffAssignments);
  },

  listPublicDepartments(params: { q?: string; page?: number; pageSize?: number }) {
    const db = getDb();
    const publishedDepts = db.websiteDepartments.filter(isPubliclyVisible);
    const deptById = new Map(publishedDepts.map((d) => [d.id, d]));
    const publishedStaffById = new Map(
      db.websiteStaffProfiles.filter(isPubliclyVisible).map((s) => [s.id, s])
    );

    const summaries: PublicDepartmentSummary[] = publishedDepts.map((dept) => {
      const hodProfile = dept.hodStaffProfileId ? publishedStaffById.get(dept.hodStaffProfileId) : undefined;
      const memberIds = new Set<string>();
      for (const a of db.departmentStaffAssignments) {
        if (a.departmentId === dept.id && publishedStaffById.has(a.staffProfileId)) {
          memberIds.add(a.staffProfileId);
        }
      }
      for (const s of publishedStaffById.values()) {
        if (s.primaryDepartmentId === dept.id || s.secondaryDepartmentIds.includes(dept.id)) {
          memberIds.add(s.id);
        }
      }

      return {
        id: dept.id,
        slug: dept.slug,
        code: dept.code,
        name: dept.name,
        shortDescription: dept.shortDescription,
        bannerImageUrl: dept.bannerImageUrl,
        contactEmail: dept.contactEmail,
        officeLocation: dept.officeLocation,
        campusName: dept.campusName,
        featured: dept.featured,
        displayOrder: dept.displayOrder,
        programmeCount: dept.programmes.length,
        staffCount: memberIds.size,
        hod: hodProfile
          ? {
              id: hodProfile.id,
              slug: hodProfile.slug,
              fullName: hodProfile.fullName,
              officialTitle: hodProfile.officialTitle,
              photoUrl: hodProfile.photoUrl,
            }
          : null,
      };
    });

    const q = (params.q ?? '').trim().toLowerCase();
    const filtered = summaries
      .filter((d) => {
        if (!q) return true;
        return `${d.name} ${d.code} ${d.shortDescription} ${d.campusName}`.toLowerCase().includes(q);
      })
      .sort((a, b) => a.displayOrder - b.displayOrder || a.name.localeCompare(b.name));

    const page = Math.max(1, Number(params.page ?? 1) || 1);
    const pageSize = Math.min(50, Math.max(1, Number(params.pageSize ?? 12) || 12));
    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / pageSize));

    // Also include map reference to prevent unused warning
    void deptById;

    return {
      items: filtered.slice((page - 1) * pageSize, page * pageSize),
      total,
      page,
      pageSize,
      totalPages,
    };
  },

  getPublicDepartmentBySlug(slug: string): PublicDepartmentDetail | null {
    const db = getDb();
    const publishedDepts = db.websiteDepartments.filter(isPubliclyVisible);
    const deptById = new Map(publishedDepts.map((d) => [d.id, d]));
    const dept = publishedDepts.find((d) => d.slug === slug);
    if (!dept) return null;

    const publishedStaff = db.websiteStaffProfiles.filter(isPubliclyVisible);
    const publishedStaffById = new Map(publishedStaff.map((s) => [s.id, s]));

    const assignmentByStaffId = new Map<string, DepartmentStaffAssignmentRecord>();
    for (const a of db.departmentStaffAssignments) {
      if (a.departmentId === dept.id) assignmentByStaffId.set(a.staffProfileId, a);
    }

    const memberProfiles = publishedStaff.filter(
      (s) =>
        assignmentByStaffId.has(s.id) ||
        s.primaryDepartmentId === dept.id ||
        s.secondaryDepartmentIds.includes(dept.id) ||
        dept.hodStaffProfileId === s.id
    );

    const staffMembers = memberProfiles
      .map((s) => toPublicStaffSummary(s, deptById, db.departmentStaffAssignments))
      .sort((a, b) => {
        const aHod = a.id === dept.hodStaffProfileId;
        const bHod = b.id === dept.hodStaffProfileId;
        if (aHod !== bHod) return aHod ? -1 : 1;
        return a.displayOrder - b.displayOrder;
      });

    const hodProfile = dept.hodStaffProfileId ? publishedStaffById.get(dept.hodStaffProfileId) : undefined;

    return {
      id: dept.id,
      slug: dept.slug,
      code: dept.code,
      name: dept.name,
      shortDescription: dept.shortDescription,
      overview: dept.overview,
      bannerImageUrl: dept.bannerImageUrl,
      contactEmail: dept.contactEmail,
      officeLocation: dept.officeLocation,
      campusName: dept.campusName,
      programmes: [...dept.programmes],
      facilities: [...dept.facilities],
      learningOutcomes: [...dept.learningOutcomes],
      careerOpportunities: [...dept.careerOpportunities],
      announcements: [...dept.announcements],
      faqs: [...dept.faqs],
      featured: dept.featured,
      displayOrder: dept.displayOrder,
      programmeCount: dept.programmes.length,
      staffCount: staffMembers.length,
      hod: hodProfile
        ? {
            id: hodProfile.id,
            slug: hodProfile.slug,
            fullName: hodProfile.fullName,
            officialTitle: hodProfile.officialTitle,
            photoUrl: hodProfile.photoUrl,
          }
        : null,
      staffMembers,
      seoTitle: dept.seoTitle ?? `${dept.name} | HI-TECH College`,
      seoDescription: dept.seoDescription ?? dept.shortDescription,
    };
  },

  // =========================================================================
  // STAFF CMS WORKSPACE OPERATIONS
  // =========================================================================
  getCmsSummary() {
    const db = getDb();
    const staff = db.websiteStaffProfiles;
    const departments = db.websiteDepartments;

    const staffByDept = departments.map((dept) => {
      const assignedIds = new Set(
        db.departmentStaffAssignments
          .filter((a) => a.departmentId === dept.id)
          .map((a) => a.staffProfileId)
      );
      for (const s of staff) {
        if (s.primaryDepartmentId === dept.id || s.secondaryDepartmentIds.includes(dept.id)) {
          assignedIds.add(s.id);
        }
      }
      return {
        departmentId: dept.id,
        departmentName: dept.name,
        status: dept.status,
        staffCount: assignedIds.size,
        hasHod: Boolean(dept.hodStaffProfileId),
      };
    });

    const staffWithoutDepartment = staff.filter(
      (s) =>
        !s.primaryDepartmentId &&
        s.secondaryDepartmentIds.length === 0 &&
        !db.departmentStaffAssignments.some((a) => a.staffProfileId === s.id)
    ).length;

    return {
      staff: {
        total: staff.length,
        published: staff.filter((s) => s.status === 'PUBLISHED').length,
        draft: staff.filter((s) => s.status === 'DRAFT').length,
        pendingApproval: staff.filter((s) => s.status === 'PENDING_APPROVAL').length,
        archived: staff.filter((s) => s.status === 'ARCHIVED').length,
        withoutDepartment: staffWithoutDepartment,
      },
      departments: {
        total: departments.length,
        published: departments.filter((d) => d.status === 'PUBLISHED').length,
        draft: departments.filter((d) => d.status === 'DRAFT').length,
        pendingApproval: departments.filter((d) => d.status === 'PENDING_APPROVAL').length,
        archived: departments.filter((d) => d.status === 'ARCHIVED').length,
      },
      staffByDepartment: staffByDept,
      pendingApprovals: [
        ...staff
          .filter((s) => s.status === 'PENDING_APPROVAL')
          .map((s) => ({
            entityType: 'STAFF_PROFILE' as const,
            id: s.id,
            title: s.fullName,
            subtitle: `${s.officialTitle} · ${s.category}`,
            submittedAt: s.submittedAt ?? s.updatedAt,
            updatedByName: s.updatedByName,
          })),
        ...departments
          .filter((d) => d.status === 'PENDING_APPROVAL')
          .map((d) => ({
            entityType: 'DEPARTMENT' as const,
            id: d.id,
            title: d.name,
            subtitle: `${d.code} · ${d.campusName}`,
            submittedAt: d.submittedAt ?? d.updatedAt,
            updatedByName: d.updatedByName,
          })),
      ],
      recentAuditLogs: db.websiteAuditLogs.slice(0, 20),
    };
  },

  listCmsStaff(filters: { q?: string; status?: string; category?: string; departmentId?: string }) {
    const db = getDb();
    const q = (filters.q ?? '').trim().toLowerCase();
    const status = (filters.status ?? 'ALL').toUpperCase();
    const category = (filters.category ?? 'ALL').trim();
    const departmentId = (filters.departmentId ?? 'ALL').trim();

    const items = db.websiteStaffProfiles
      .filter((s) => {
        if (status !== 'ALL' && s.status !== status) return false;
        if (category !== 'ALL' && s.category !== category) return false;
        if (
          departmentId !== 'ALL' &&
          s.primaryDepartmentId !== departmentId &&
          !s.secondaryDepartmentIds.includes(departmentId) &&
          !db.departmentStaffAssignments.some(
            (a) => a.staffProfileId === s.id && a.departmentId === departmentId
          )
        ) {
          return false;
        }
        if (q) {
          const hay = `${s.fullName} ${s.officialTitle} ${s.designation} ${s.category} ${s.publicEmail ?? ''}`.toLowerCase();
          return hay.includes(q);
        }
        return true;
      })
      .sort((a, b) => a.displayOrder - b.displayOrder || a.fullName.localeCompare(b.fullName));

    return {
      items,
      categories: [...WEBSITE_STAFF_CATEGORIES],
      departments: db.websiteDepartments.map((d) => ({ id: d.id, name: d.name, slug: d.slug, status: d.status })),
    };
  },

  createStaffProfile(
    actor: Pick<AuthenticatedSessionUser, 'id' | 'fullName' | 'role'>,
    input: Partial<WebsiteStaffProfileRecord>
  ): WebsiteStaffProfileRecord {
    const db = getDb();
    const fullName = String(input.fullName ?? '').trim();
    const officialTitle = String(input.officialTitle ?? '').trim();
    if (!fullName || !officialTitle) {
      throw new Error('Staff full name and official title are required.');
    }

    const slugs = new Set(db.websiteStaffProfiles.map((s) => s.slug));
    const slug = makeUniqueSlug(input.slug || fullName, slugs);
    const now = new Date().toISOString();

    const record: WebsiteStaffProfileRecord = {
      id: `wstaff-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      slug,
      fullName,
      titlePrefix: input.titlePrefix ?? null,
      officialTitle,
      positionTitle: String(input.positionTitle ?? officialTitle).trim(),
      designation: String(input.designation ?? '').trim(),
      category: (input.category && WEBSITE_STAFF_CATEGORIES.includes(input.category)
        ? input.category
        : 'Lecturers and trainers') as WebsiteStaffCategory,
      primaryDepartmentId: input.primaryDepartmentId || null,
      secondaryDepartmentIds: Array.isArray(input.secondaryDepartmentIds)
        ? input.secondaryDepartmentIds
        : [],
      photoUrl: input.photoUrl ?? null,
      biography: String(input.biography ?? '').trim(),
      academicQualifications: Array.isArray(input.academicQualifications)
        ? input.academicQualifications.filter(Boolean)
        : [],
      professionalCertifications: Array.isArray(input.professionalCertifications)
        ? input.professionalCertifications.filter(Boolean)
        : [],
      specializations: Array.isArray(input.specializations) ? input.specializations.filter(Boolean) : [],
      subjectsTaught: Array.isArray(input.subjectsTaught) ? input.subjectsTaught.filter(Boolean) : [],
      publicEmail: input.publicEmail ? String(input.publicEmail).trim() : null,
      officeLocation: input.officeLocation ? String(input.officeLocation).trim() : null,
      officeHours: input.officeHours ? String(input.officeHours).trim() : null,
      linkedinUrl: input.linkedinUrl ? String(input.linkedinUrl).trim() : null,
      featured: Boolean(input.featured),
      displayOrder: Number(input.displayOrder) || db.websiteStaffProfiles.length + 1,
      showOnPublicWebsite: input.showOnPublicWebsite ?? false,
      status: 'DRAFT',
      submittedAt: null,
      approvedAt: null,
      approvedById: null,
      approvedByName: null,
      publishedAt: null,
      archivedAt: null,
      updatedById: actor.id,
      updatedByName: actor.fullName,
      createdAt: now,
      updatedAt: now,
      seoTitle: input.seoTitle,
      seoDescription: input.seoDescription,
    };

    db.websiteStaffProfiles.push(record);
    appendWebsiteAudit(actor, {
      entityType: 'STAFF_PROFILE',
      entityId: record.id,
      entityLabel: record.fullName,
      action: 'STAFF_CREATED_DRAFT',
      detail: `Created draft staff profile for ${record.fullName} (${record.category}).`,
    });
    saveDb(db);
    return record;
  },

  updateStaffProfile(
    actor: Pick<AuthenticatedSessionUser, 'id' | 'fullName' | 'role'>,
    id: string,
    input: Partial<WebsiteStaffProfileRecord>
  ): WebsiteStaffProfileRecord {
    const db = getDb();
    const idx = db.websiteStaffProfiles.findIndex((s) => s.id === id);
    if (idx === -1) throw new Error('Staff profile not found.');

    const current = db.websiteStaffProfiles[idx];
    const now = new Date().toISOString();

    const updated: WebsiteStaffProfileRecord = {
      ...current,
      fullName: input.fullName !== undefined ? String(input.fullName).trim() : current.fullName,
      titlePrefix: input.titlePrefix !== undefined ? input.titlePrefix : current.titlePrefix,
      officialTitle: input.officialTitle !== undefined ? String(input.officialTitle).trim() : current.officialTitle,
      positionTitle: input.positionTitle !== undefined ? String(input.positionTitle).trim() : current.positionTitle,
      designation: input.designation !== undefined ? String(input.designation).trim() : current.designation,
      category:
        input.category && WEBSITE_STAFF_CATEGORIES.includes(input.category)
          ? input.category
          : current.category,
      primaryDepartmentId:
        input.primaryDepartmentId !== undefined ? input.primaryDepartmentId : current.primaryDepartmentId,
      secondaryDepartmentIds: Array.isArray(input.secondaryDepartmentIds)
        ? input.secondaryDepartmentIds
        : current.secondaryDepartmentIds,
      photoUrl: input.photoUrl !== undefined ? input.photoUrl : current.photoUrl,
      biography: input.biography !== undefined ? String(input.biography) : current.biography,
      academicQualifications: Array.isArray(input.academicQualifications)
        ? input.academicQualifications.filter(Boolean)
        : current.academicQualifications,
      professionalCertifications: Array.isArray(input.professionalCertifications)
        ? input.professionalCertifications.filter(Boolean)
        : current.professionalCertifications,
      specializations: Array.isArray(input.specializations)
        ? input.specializations.filter(Boolean)
        : current.specializations,
      subjectsTaught: Array.isArray(input.subjectsTaught)
        ? input.subjectsTaught.filter(Boolean)
        : current.subjectsTaught,
      publicEmail: input.publicEmail !== undefined ? input.publicEmail : current.publicEmail,
      officeLocation: input.officeLocation !== undefined ? input.officeLocation : current.officeLocation,
      officeHours: input.officeHours !== undefined ? input.officeHours : current.officeHours,
      linkedinUrl: input.linkedinUrl !== undefined ? input.linkedinUrl : current.linkedinUrl,
      featured: input.featured !== undefined ? Boolean(input.featured) : current.featured,
      displayOrder: input.displayOrder !== undefined ? Number(input.displayOrder) : current.displayOrder,
      showOnPublicWebsite:
        input.showOnPublicWebsite !== undefined ? Boolean(input.showOnPublicWebsite) : current.showOnPublicWebsite,
      seoTitle: input.seoTitle !== undefined ? input.seoTitle : current.seoTitle,
      seoDescription: input.seoDescription !== undefined ? input.seoDescription : current.seoDescription,
      updatedById: actor.id,
      updatedByName: actor.fullName,
      updatedAt: now,
    };

    db.websiteStaffProfiles[idx] = updated;
    appendWebsiteAudit(actor, {
      entityType: 'STAFF_PROFILE',
      entityId: updated.id,
      entityLabel: updated.fullName,
      action: 'STAFF_UPDATED',
      detail: `Updated staff profile fields for ${updated.fullName}.`,
    });
    saveDb(db);
    return updated;
  },

  transitionStaffStatus(
    actor: Pick<AuthenticatedSessionUser, 'id' | 'fullName' | 'role'>,
    id: string,
    targetAction: 'SUBMIT' | 'APPROVE' | 'PUBLISH' | 'ARCHIVE' | 'RETURN_TO_DRAFT'
  ): WebsiteStaffProfileRecord {
    const db = getDb();
    const record = db.websiteStaffProfiles.find((s) => s.id === id);
    if (!record) throw new Error('Staff profile not found.');

    const now = new Date().toISOString();
    if (targetAction === 'SUBMIT') {
      record.status = 'PENDING_APPROVAL';
      record.submittedAt = now;
    } else if (targetAction === 'APPROVE') {
      record.status = 'PUBLISHED';
      record.showOnPublicWebsite = true;
      record.approvedAt = now;
      record.approvedById = actor.id;
      record.approvedByName = actor.fullName;
      record.publishedAt = now;
    } else if (targetAction === 'PUBLISH') {
      record.status = 'PUBLISHED';
      record.showOnPublicWebsite = true;
      record.publishedAt = now;
      record.approvedAt = record.approvedAt ?? now;
      record.approvedById = record.approvedById ?? actor.id;
      record.approvedByName = record.approvedByName ?? actor.fullName;
    } else if (targetAction === 'ARCHIVE') {
      record.status = 'ARCHIVED';
      record.showOnPublicWebsite = false;
      record.archivedAt = now;
    } else if (targetAction === 'RETURN_TO_DRAFT') {
      record.status = 'DRAFT';
      record.showOnPublicWebsite = false;
    }

    record.updatedById = actor.id;
    record.updatedByName = actor.fullName;
    record.updatedAt = now;

    appendWebsiteAudit(actor, {
      entityType: 'STAFF_PROFILE',
      entityId: record.id,
      entityLabel: record.fullName,
      action: `STAFF_${targetAction}`,
      detail: `Changed status of ${record.fullName} to ${record.status}.`,
    });
    saveDb(db);
    return record;
  },

  listCmsDepartments(filters: { q?: string; status?: string }) {
    const db = getDb();
    const q = (filters.q ?? '').trim().toLowerCase();
    const status = (filters.status ?? 'ALL').toUpperCase();

    const items = db.websiteDepartments
      .filter((d) => {
        if (status !== 'ALL' && d.status !== status) return false;
        if (q) {
          return `${d.name} ${d.code} ${d.shortDescription}`.toLowerCase().includes(q);
        }
        return true;
      })
      .sort((a, b) => a.displayOrder - b.displayOrder || a.name.localeCompare(b.name))
      .map((dept) => ({
        ...dept,
        assignments: db.departmentStaffAssignments.filter((a) => a.departmentId === dept.id),
      }));

    return {
      items,
      staffOptions: db.websiteStaffProfiles.map((s) => ({
        id: s.id,
        fullName: s.fullName,
        officialTitle: s.officialTitle,
        category: s.category,
        status: s.status,
      })),
    };
  },

  createDepartment(
    actor: Pick<AuthenticatedSessionUser, 'id' | 'fullName' | 'role'>,
    input: Partial<WebsiteDepartmentRecord>
  ): WebsiteDepartmentRecord {
    const db = getDb();
    const name = String(input.name ?? '').trim();
    const code = String(input.code ?? '').trim().toUpperCase() || `DEPT-${db.websiteDepartments.length + 1}`;
    if (!name) throw new Error('Department name is required.');

    const slugs = new Set(db.websiteDepartments.map((d) => d.slug));
    const slug = makeUniqueSlug(input.slug || name, slugs);
    const now = new Date().toISOString();

    const dept: WebsiteDepartmentRecord = {
      id: `wdept-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      slug,
      code,
      name,
      shortDescription: String(input.shortDescription ?? '').trim(),
      overview: String(input.overview ?? '').trim(),
      bannerImageUrl: input.bannerImageUrl ?? '/src/assets/images/hitech_innovation_campus_1794981896251.jpg',
      hodStaffProfileId: input.hodStaffProfileId ?? null,
      contactEmail: input.contactEmail ?? null,
      officeLocation: input.officeLocation ?? null,
      campusName: String(input.campusName ?? 'Nairobi Main Campus'),
      programmes: Array.isArray(input.programmes) ? input.programmes : [],
      facilities: Array.isArray(input.facilities) ? input.facilities.filter(Boolean) : [],
      learningOutcomes: Array.isArray(input.learningOutcomes) ? input.learningOutcomes.filter(Boolean) : [],
      careerOpportunities: Array.isArray(input.careerOpportunities) ? input.careerOpportunities.filter(Boolean) : [],
      announcements: Array.isArray(input.announcements) ? input.announcements : [],
      faqs: Array.isArray(input.faqs) ? input.faqs : [],
      featured: Boolean(input.featured),
      displayOrder: Number(input.displayOrder) || db.websiteDepartments.length + 1,
      showOnPublicWebsite: false,
      status: 'DRAFT',
      submittedAt: null,
      approvedAt: null,
      approvedById: null,
      approvedByName: null,
      publishedAt: null,
      archivedAt: null,
      updatedById: actor.id,
      updatedByName: actor.fullName,
      createdAt: now,
      updatedAt: now,
      seoTitle: input.seoTitle,
      seoDescription: input.seoDescription,
    };

    db.websiteDepartments.push(dept);
    appendWebsiteAudit(actor, {
      entityType: 'DEPARTMENT',
      entityId: dept.id,
      entityLabel: dept.name,
      action: 'DEPARTMENT_CREATED_DRAFT',
      detail: `Created draft department page for ${dept.name} (${dept.code}).`,
    });
    saveDb(db);
    return dept;
  },

  updateDepartment(
    actor: Pick<AuthenticatedSessionUser, 'id' | 'fullName' | 'role'>,
    id: string,
    input: Partial<WebsiteDepartmentRecord>
  ): WebsiteDepartmentRecord {
    const db = getDb();
    const idx = db.websiteDepartments.findIndex((d) => d.id === id);
    if (idx === -1) throw new Error('Department not found.');

    const current = db.websiteDepartments[idx];
    const updated: WebsiteDepartmentRecord = {
      ...current,
      code: input.code !== undefined ? String(input.code).trim().toUpperCase() : current.code,
      name: input.name !== undefined ? String(input.name).trim() : current.name,
      shortDescription:
        input.shortDescription !== undefined ? String(input.shortDescription).trim() : current.shortDescription,
      overview: input.overview !== undefined ? String(input.overview) : current.overview,
      bannerImageUrl: input.bannerImageUrl !== undefined ? input.bannerImageUrl : current.bannerImageUrl,
      hodStaffProfileId:
        input.hodStaffProfileId !== undefined ? input.hodStaffProfileId : current.hodStaffProfileId,
      contactEmail: input.contactEmail !== undefined ? input.contactEmail : current.contactEmail,
      officeLocation: input.officeLocation !== undefined ? input.officeLocation : current.officeLocation,
      campusName: input.campusName !== undefined ? String(input.campusName) : current.campusName,
      programmes: Array.isArray(input.programmes) ? input.programmes : current.programmes,
      facilities: Array.isArray(input.facilities) ? input.facilities.filter(Boolean) : current.facilities,
      learningOutcomes: Array.isArray(input.learningOutcomes)
        ? input.learningOutcomes.filter(Boolean)
        : current.learningOutcomes,
      careerOpportunities: Array.isArray(input.careerOpportunities)
        ? input.careerOpportunities.filter(Boolean)
        : current.careerOpportunities,
      announcements: Array.isArray(input.announcements) ? input.announcements : current.announcements,
      faqs: Array.isArray(input.faqs) ? input.faqs : current.faqs,
      featured: input.featured !== undefined ? Boolean(input.featured) : current.featured,
      displayOrder: input.displayOrder !== undefined ? Number(input.displayOrder) : current.displayOrder,
      showOnPublicWebsite:
        input.showOnPublicWebsite !== undefined ? Boolean(input.showOnPublicWebsite) : current.showOnPublicWebsite,
      seoTitle: input.seoTitle !== undefined ? input.seoTitle : current.seoTitle,
      seoDescription: input.seoDescription !== undefined ? input.seoDescription : current.seoDescription,
      updatedById: actor.id,
      updatedByName: actor.fullName,
      updatedAt: new Date().toISOString(),
    };

    db.websiteDepartments[idx] = updated;
    appendWebsiteAudit(actor, {
      entityType: 'DEPARTMENT',
      entityId: updated.id,
      entityLabel: updated.name,
      action: 'DEPARTMENT_UPDATED',
      detail: `Updated public content and settings for department ${updated.name}.`,
    });
    saveDb(db);
    return updated;
  },

  transitionDepartmentStatus(
    actor: Pick<AuthenticatedSessionUser, 'id' | 'fullName' | 'role'>,
    id: string,
    targetAction: 'SUBMIT' | 'APPROVE' | 'PUBLISH' | 'ARCHIVE' | 'RETURN_TO_DRAFT'
  ): WebsiteDepartmentRecord {
    const db = getDb();
    const dept = db.websiteDepartments.find((d) => d.id === id);
    if (!dept) throw new Error('Department not found.');

    const now = new Date().toISOString();
    if (targetAction === 'SUBMIT') {
      dept.status = 'PENDING_APPROVAL';
      dept.submittedAt = now;
    } else if (targetAction === 'APPROVE' || targetAction === 'PUBLISH') {
      dept.status = 'PUBLISHED';
      dept.showOnPublicWebsite = true;
      dept.publishedAt = now;
      dept.approvedAt = dept.approvedAt ?? now;
      dept.approvedById = actor.id;
      dept.approvedByName = actor.fullName;
    } else if (targetAction === 'ARCHIVE') {
      dept.status = 'ARCHIVED';
      dept.showOnPublicWebsite = false;
      dept.archivedAt = now;
    } else if (targetAction === 'RETURN_TO_DRAFT') {
      dept.status = 'DRAFT';
      dept.showOnPublicWebsite = false;
    }

    dept.updatedById = actor.id;
    dept.updatedByName = actor.fullName;
    dept.updatedAt = now;

    appendWebsiteAudit(actor, {
      entityType: 'DEPARTMENT',
      entityId: dept.id,
      entityLabel: dept.name,
      action: `DEPARTMENT_${targetAction}`,
      detail: `Transitioned ${dept.name} status to ${dept.status}.`,
    });
    saveDb(db);
    return dept;
  },

  assignStaffToDepartment(
    actor: Pick<AuthenticatedSessionUser, 'id' | 'fullName' | 'role'>,
    departmentId: string,
    assignments: {
      staffProfileId: string;
      isHod: boolean;
      roleInDepartment?: string;
      isPrimaryDepartment?: boolean;
      displayOrder?: number;
    }[]
  ) {
    const db = getDb();
    const dept = db.websiteDepartments.find((d) => d.id === departmentId);
    if (!dept) throw new Error('Department not found.');

    const hodCount = assignments.filter((a) => a.isHod).length;
    if (hodCount > 1) {
      throw new Error('Only one Head of Department (HOD) may be assigned per academic department.');
    }

    const now = new Date().toISOString();
    const validStaffIds = new Set(db.websiteStaffProfiles.map((s) => s.id));
    for (const item of assignments) {
      if (!validStaffIds.has(item.staffProfileId)) {
        throw new Error(`Referenced staff profile ${item.staffProfileId} does not exist.`);
      }
    }

    // Replace assignments for this department transactionally
    db.departmentStaffAssignments = db.departmentStaffAssignments.filter(
      (a) => a.departmentId !== departmentId
    );

    const newAssignments: DepartmentStaffAssignmentRecord[] = assignments.map((item, idx) => ({
      id: `dsa-${Date.now()}-${idx}-${crypto.randomBytes(2).toString('hex')}`,
      departmentId,
      staffProfileId: item.staffProfileId,
      isHod: Boolean(item.isHod),
      roleInDepartment: String(item.roleInDepartment || (item.isHod ? 'Head of Department' : 'Faculty Member')).trim(),
      isPrimaryDepartment: Boolean(item.isPrimaryDepartment),
      displayOrder: item.displayOrder ?? idx + 1,
      assignedById: actor.id,
      assignedAt: now,
    }));

    db.departmentStaffAssignments.push(...newAssignments);
    const hodEntry = newAssignments.find((a) => a.isHod);
    dept.hodStaffProfileId = hodEntry ? hodEntry.staffProfileId : null;
    dept.updatedById = actor.id;
    dept.updatedByName = actor.fullName;
    dept.updatedAt = now;

    appendWebsiteAudit(actor, {
      entityType: 'ASSIGNMENT',
      entityId: dept.id,
      entityLabel: dept.name,
      action: 'DEPARTMENT_STAFF_ASSIGNED',
      detail: `Updated department staff roster (${newAssignments.length} member(s), HOD: ${hodEntry ? hodEntry.staffProfileId : 'None'}).`,
    });
    saveDb(db);
    return { department: dept, assignments: newAssignments };
  },

  exportPublicDirectoryCsv(actor: Pick<AuthenticatedSessionUser, 'id' | 'fullName' | 'role'>): string {
    const db = getDb();
    const deptMap = new Map(db.websiteDepartments.map((d) => [d.id, d.name]));
    const headers = [
      'Full Name',
      'Official Title',
      'Category',
      'Designation',
      'Primary Department',
      'Public Email',
      'Office Location',
      'Office Hours',
    ];
    const rows = db.websiteStaffProfiles
      .filter(isPubliclyVisible)
      .map((s) =>
        [
          escapeCsvCell(s.fullName),
          escapeCsvCell(s.officialTitle),
          escapeCsvCell(s.category),
          escapeCsvCell(s.designation),
          escapeCsvCell(s.primaryDepartmentId ? deptMap.get(s.primaryDepartmentId) ?? '' : ''),
          escapeCsvCell(s.publicEmail),
          escapeCsvCell(s.officeLocation),
          escapeCsvCell(s.officeHours),
        ].join(',')
      );

    appendWebsiteAudit(actor, {
      entityType: 'STAFF_PROFILE',
      entityId: 'export-csv',
      entityLabel: 'Public Staff Directory CSV',
      action: 'DIRECTORY_CSV_EXPORTED',
      detail: `Exported ${rows.length} published public staff records to CSV (private HR fields excluded).`,
    });
    saveDb(db);
    return [headers.map((h) => escapeCsvCell(h)).join(','), ...rows].join('\r\n');
  },
};
```


---

## `server/modules/website/website.types.ts`

```typescript
export type WebsiteContentStatus =
  | 'DRAFT'
  | 'PENDING_APPROVAL'
  | 'PUBLISHED'
  | 'ARCHIVED';

export const WEBSITE_STAFF_CATEGORIES = [
  'College leadership',
  "Principal's office",
  'Deputy Principal',
  'Registrar',
  'Heads of Departments',
  'Lecturers and trainers',
  'ICT and technical support',
  'Finance and administration',
  'Human Resource',
  'Library staff',
  'Student affairs and welfare',
  'Admissions and marketing',
  'Quality assurance',
  'Examination and certification office',
  'Support and maintenance staff',
] as const;

export type WebsiteStaffCategory = (typeof WEBSITE_STAFF_CATEGORIES)[number];

export interface WebsiteStaffProfileRecord {
  id: string;
  slug: string;
  fullName: string;
  titlePrefix: string | null;
  officialTitle: string;
  positionTitle: string;
  designation: string;
  category: WebsiteStaffCategory;
  primaryDepartmentId: string | null;
  secondaryDepartmentIds: string[];
  photoUrl: string | null;
  biography: string;
  academicQualifications: string[];
  professionalCertifications: string[];
  specializations: string[];
  subjectsTaught: string[];
  publicEmail: string | null;
  officeLocation: string | null;
  officeHours: string | null;
  linkedinUrl: string | null;
  featured: boolean;
  displayOrder: number;
  showOnPublicWebsite: boolean;
  status: WebsiteContentStatus;
  submittedAt: string | null;
  approvedAt: string | null;
  approvedById: string | null;
  approvedByName: string | null;
  publishedAt: string | null;
  archivedAt: string | null;
  updatedById: string;
  updatedByName: string;
  createdAt: string;
  updatedAt: string;
  seoTitle?: string;
  seoDescription?: string;
  // STRICTLY CONFIDENTIAL INTERNAL HR FIELDS — NEVER EXPOSED BY PUBLIC API
  privatePhone?: string;
  personalAddress?: string;
  employmentContractType?: string;
  salaryBandConfidential?: string;
}

export interface WebsiteDepartmentProgrammeItem {
  code: string;
  title: string;
  level: 'Diploma' | 'Certificate' | 'Professional' | 'Short Course';
  duration: string;
  entryRequirements: string;
  studyModes: string[];
  examiningBody: string;
}

export interface WebsiteDepartmentAnnouncement {
  id: string;
  title: string;
  date: string;
  summary: string;
}

export interface WebsiteDepartmentFaq {
  question: string;
  answer: string;
}

export interface WebsiteDepartmentRecord {
  id: string;
  slug: string;
  code: string;
  name: string;
  shortDescription: string;
  overview: string;
  visionMission?: string;
  bannerImageUrl: string | null;
  hodStaffProfileId: string | null;
  contactEmail: string | null;
  officeLocation: string | null;
  campusName: string;
  programmes: WebsiteDepartmentProgrammeItem[];
  facilities: string[];
  learningOutcomes: string[];
  careerOpportunities: string[];
  announcements: WebsiteDepartmentAnnouncement[];
  faqs: WebsiteDepartmentFaq[];
  featured: boolean;
  displayOrder: number;
  showOnPublicWebsite: boolean;
  status: WebsiteContentStatus;
  submittedAt: string | null;
  approvedAt: string | null;
  approvedById: string | null;
  approvedByName: string | null;
  publishedAt: string | null;
  archivedAt: string | null;
  updatedById: string;
  updatedByName: string;
  createdAt: string;
  updatedAt: string;
  seoTitle?: string;
  seoDescription?: string;
}

export interface DepartmentStaffAssignmentRecord {
  id: string;
  departmentId: string;
  staffProfileId: string;
  isHod: boolean;
  roleInDepartment: string;
  isPrimaryDepartment: boolean;
  displayOrder: number;
  assignedById: string;
  assignedAt: string;
}

export interface WebsiteAuditLogRecord {
  id: string;
  entityType: 'STAFF_PROFILE' | 'DEPARTMENT' | 'ASSIGNMENT';
  entityId: string;
  entityLabel: string;
  action: string;
  actorId: string;
  actorName: string;
  actorRole: string;
  detail: string;
  createdAt: string;
}

export type AdmissionWorkflowStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'DOCUMENTS_REQUIRED'
  | 'APPROVED'
  | 'OFFER_SENT'
  | 'OFFER_ACCEPTED'
  | 'REJECTED'
  | 'WITHDRAWN'
  | 'REGISTERED';

export interface AdmissionApplicationRecord {
  id: string;
  applicationNumber: string;
  applicantName: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  nationalIdOrIndex: string;
  programmeName: string;
  departmentName?: string;
  campusName: string;
  intakeName: string;
  studyMode: string;
  meanGrade: string;
  status: AdmissionWorkflowStatus;
  missingDocumentsNote?: string | null;
  documents: { name: string; status: 'VERIFIED' | 'PENDING' | 'MISSING' }[];
  offerLetterRef?: string | null;
  offerIssuedAt?: string | null;
  acceptedAt?: string | null;
  reviewedByName?: string | null;
  approvedByName?: string | null;
  generatedStudentRegNo?: string | null;
  linkedStudentId?: string | null;
  submittedAt: string;
  updatedAt: string;
}
```


---

## `src/App.tsx`

```tsx
/**
 * HI-TECH College Integrated Digital Academic & Certification Platform
 * Multi-Role Enterprise ERP & Central Registration Number Generator Suite
 */

import React, { useCallback, useEffect, useState } from "react";
import StudentDashboard from "./modules/student/StudentDashboard";
import StaffPortal from "./modules/staff/StaffPortal";
import RegistrationGeneratorPortal from "./components/RegistrationGeneratorPortal";
import LibraryPortal from "./modules/library/LibraryPortal";
import ExaminationPortal from "./modules/examination/ExaminationPortal";
import AdmissionsPortal from "./modules/admissions/AdmissionsPortal";
import RegistrarPortal from "./modules/registrar/RegistrarPortal";
import FinancePortal from "./modules/finance/FinancePortal";
import LecturerPortal from "./modules/lecturer/LecturerPortal";
import MasterFeatureCataloguePortal from "./modules/catalogue/MasterFeatureCataloguePortal";
import ChatbotAdminPortal from "./modules/chatbot/ChatbotAdminPortal";
import AIGovernancePortal from "./modules/ai-governance/AIGovernancePortal";
import HostelsServicesPortal from "./modules/hostels/HostelsServicesPortal";
import HRStaffPortal from "./modules/hr/HRStaffPortal";
import ElectionsCommunityPortal from "./modules/community/ElectionsCommunityPortal";
import EngagementHubPortal from "./modules/engagement/EngagementHubPortal";
import QualityReportsPortal from "./modules/quality/QualityReportsPortal";
import AISupportCentrePortal from "./modules/ai-support/AISupportCentrePortal";
import CampusServicesPortal from "./modules/campus-services/CampusServicesPortal";
import ActivateAccountPage from "./modules/activation/ActivateAccountPage";
import PortalLoginPage from "./modules/auth/PortalLoginPage";
import StudentLoginPage from "./modules/auth/StudentLoginPage";
import ForgotPasswordPage from "./modules/auth/ForgotPasswordPage";
import ResetPasswordPage from "./modules/auth/ResetPasswordPage";
import ChangePasswordPage from "./modules/auth/ChangePasswordPage";
import VerifyEmailPage from "./modules/auth/VerifyEmailPage";
import CompleteProfilePage from "./modules/auth/CompleteProfilePage";
import AccountSecurityPage from "./modules/security/AccountSecurityPage";
import StudentProfileDetailPage from "./modules/sis/StudentProfileDetailPage";
import PublicWebsite from "./website/PublicWebsite";
import UserPortalShell from "./components/UserPortalShell";
import { ScrollProgressBar, ScrollToTopButton } from "./components/ScrollView";
import { AuthProvider } from "./auth/AuthProvider";
import { ProtectedRoute } from "./auth/ProtectedRoute";
import { PortalRedirect } from "./auth/PortalRedirect";
import StaffUserManagementPage from "./modules/users/StaffUserManagementPage";
import GlobalPortalSwitcherModal from "./components/GlobalPortalSwitcherModal";
import { PortalShellProvider, usePortalShellContext } from "./context/PortalShellContext";
import { ThemeProvider } from "./context/ThemeContext";
import { ToastProvider } from "./shared/components/toast/ToastProvider";
import { getPortalShellConfig, ShellRoleKey } from "./config/portalShellConfigs";
import { STAFF_ACCOUNTS, type StaffRole } from "./config/staff-navigation";
import {
  resolveStudentSectionFromPath,
  type StudentPortalSection,
} from "./services/studentPortalService";
import { PortalRole } from "./types";

const WEBSITE_PAGES = new Set([
  "home",
  "about",
  "departments",
  "department-details",
  "our-staff",
  "staff-details",
  "academics",
  "course-details",
  "admissions",
  "apply",
  "campus",
  "student-life",
  "campus-life",
  "events",
  "events-calendar",
  "events-verify-ticket",
  "event-details",
  "event-register",
  "event-confirmation",
  "graduation",
  "news",
  "resources",
  "portal-guide",
  "contact",
  "verify",
  "privacy-policy",
  "cookie-policy",
  "terms",
  "accessibility",
  "fees",
  "sitemap",
  "not-found",
]);

const PORTAL_ROLES = new Set<PortalRole>([
  "website",
  "catalogue",
  "chatbot-admin",
  "ai-governance",
  "student",
  "staff",
  "generator",
  "lecturer",
  "registrar",
  "finance",
  "library",
  "examination",
  "admissions",
  "hostels",
  "hr",
  "community",
  "engagement",
  "quality-reports",
  "ai-support",
  "campus-services",
  "staff-users",
]);

interface RouteState {
  mode:
    | "website"
    | "portal"
    | "activate"
    | "login"
    | "student-login"
    | "forgot-password"
    | "reset-password"
    | "change-password"
    | "verify-email"
    | "complete-profile"
    | "portal-redirect"
    | "security"
    | "sis-detail";
  role: PortalRole;
  websitePage: string;
  websiteSlug?: string;
  websiteToken?: string;
  staffInitialPath: string;
  studentInitialSection?: StudentPortalSection;
  authenticatedStaffRole?: StaffRole;
  openLoginModal: boolean;
  activationToken?: string;
  resetToken?: string;
  sisStudentId?: string;
}

function parseLocationToRoute(): RouteState {
  if (typeof window === "undefined") {
    return {
      mode: "website",
      role: "website",
      websitePage: "home",
      staffInitialPath: "/staff/dashboard",
      openLoginModal: false,
    };
  }

  const pathname = window.location.pathname.replace(/\/+$/, "") || "/";
  const params = new URLSearchParams(window.location.search);

  if (pathname === "/activate-account" || pathname === "/activate") {
    return {
      mode: "activate",
      role: "website",
      websitePage: "home",
      staffInitialPath: "/staff/dashboard",
      openLoginModal: false,
      activationToken: params.get("token") ?? undefined,
    };
  }

  if (pathname === "/portal/student/login") {
    return {
      mode: "student-login",
      role: "website",
      websitePage: "home",
      staffInitialPath: "/staff/dashboard",
      openLoginModal: false,
    };
  }

  if (pathname === "/portal/login") {
    return {
      mode: "login",
      role: "website",
      websitePage: "home",
      staffInitialPath: "/staff/dashboard",
      openLoginModal: false,
    };
  }

  if (pathname === "/portal/forgot-password") {
    return {
      mode: "forgot-password",
      role: "website",
      websitePage: "home",
      staffInitialPath: "/staff/dashboard",
      openLoginModal: false,
    };
  }

  if (pathname === "/portal/reset-password") {
    return {
      mode: "reset-password",
      role: "website",
      websitePage: "home",
      staffInitialPath: "/staff/dashboard",
      openLoginModal: false,
      resetToken: params.get("token") ?? undefined,
    };
  }

  if (pathname === "/portal/change-password") {
    return {
      mode: "change-password",
      role: "website",
      websitePage: "home",
      staffInitialPath: "/staff/dashboard",
      openLoginModal: false,
    };
  }

  if (pathname === "/portal/verify-email") {
    return {
      mode: "verify-email",
      role: "website",
      websitePage: "home",
      staffInitialPath: "/staff/dashboard",
      openLoginModal: false,
    };
  }

  if (pathname === "/portal/complete-profile") {
    return {
      mode: "complete-profile",
      role: "website",
      websitePage: "home",
      staffInitialPath: "/staff/dashboard",
      openLoginModal: false,
    };
  }

  if (pathname === "/portal/dashboard" || pathname === "/portal") {
    return {
      mode: "portal-redirect",
      role: "website",
      websitePage: "home",
      staffInitialPath: "/staff/dashboard",
      openLoginModal: false,
    };
  }

  if (pathname === "/portal/security") {
    return {
      mode: "security",
      role: "website",
      websitePage: "home",
      staffInitialPath: "/staff/security",
      openLoginModal: false,
    };
  }

  if (pathname.startsWith("/portal/sis/students/")) {
    const studentId = pathname.slice("/portal/sis/students/".length).split("/")[0];
    if (studentId) {
      return {
        mode: "sis-detail",
        role: "website",
        websitePage: "home",
        staffInitialPath: "/staff/sis",
        openLoginModal: false,
        sisStudentId: decodeURIComponent(studentId),
      };
    }
  }

  if (pathname === "/portal/admin/users/manual-registration") {
    return {
      mode: "portal",
      role: "staff",
      websitePage: "home",
      staffInitialPath: "/staff/admin/users/manual-registration",
      openLoginModal: false,
    };
  }

  if (pathname === "/portal/staff/events" || pathname.startsWith("/portal/staff/events/")) {
    const subSection = pathname.slice("/portal/staff/events".length);
    return {
      mode: "portal",
      role: "staff",
      websitePage: "home",
      staffInitialPath: `/staff/events${subSection}`,
      openLoginModal: false,
    };
  }

  if (pathname === "/portal/student" || pathname.startsWith("/portal/student/")) {
    return {
      mode: "portal",
      role: "student",
      websitePage: "home",
      staffInitialPath: "/staff/dashboard",
      studentInitialSection: resolveStudentSectionFromPath(pathname),
      openLoginModal: false,
    };
  }

  if (pathname.startsWith("/portal/")) {
    const seg = pathname.slice("/portal/".length).split("/")[0] as PortalRole;
    if (PORTAL_ROLES.has(seg) && seg !== "website") {
      return {
        mode: "portal",
        role: seg,
        websitePage: "home",
        staffInitialPath: "/staff/dashboard",
        openLoginModal: false,
      };
    }
  }

  if (pathname === "/events/calendar") {
    return {
      mode: "website",
      role: "website",
      websitePage: "events-calendar",
      staffInitialPath: "/staff/dashboard",
      openLoginModal: false,
    };
  }

  if (pathname === "/events/verify-ticket") {
    return {
      mode: "website",
      role: "website",
      websitePage: "events-verify-ticket",
      websiteSlug: params.get("code") ?? undefined,
      staffInitialPath: "/staff/dashboard",
      openLoginModal: false,
    };
  }

  if (pathname.startsWith("/events/feedback/")) {
    const eventSlug = pathname.slice("/events/feedback/".length).split("/")[0];
    if (eventSlug) {
      return {
        mode: "website",
        role: "website",
        websitePage: "event-details",
        websiteSlug: decodeURIComponent(eventSlug),
        staffInitialPath: "/staff/dashboard",
        openLoginModal: false,
      };
    }
  }

  if (pathname.startsWith("/events/register/")) {
    const eventId = pathname.slice("/events/register/".length).split("/")[0];
    if (eventId) {
      return {
        mode: "website",
        role: "website",
        websitePage: "event-register",
        websiteSlug: decodeURIComponent(eventId),
        staffInitialPath: "/staff/dashboard",
        openLoginModal: false,
      };
    }
  }

  if (pathname.startsWith("/events/my-registration/")) {
    const regId = pathname.slice("/events/my-registration/".length).split("/")[0];
    if (regId) {
      return {
        mode: "website",
        role: "website",
        websitePage: "event-confirmation",
        websiteSlug: decodeURIComponent(regId),
        websiteToken: params.get("token") ?? undefined,
        staffInitialPath: "/staff/dashboard",
        openLoginModal: false,
      };
    }
  }

  if (pathname.startsWith("/events/")) {
    const eventSlug = pathname.slice("/events/".length).split("/")[0];
    if (eventSlug) {
      return {
        mode: "website",
        role: "website",
        websitePage: "event-details",
        websiteSlug: decodeURIComponent(eventSlug),
        staffInitialPath: "/staff/dashboard",
        openLoginModal: false,
      };
    }
  }

  if (pathname.startsWith("/our-staff/")) {
    const staffSlug = pathname.slice("/our-staff/".length).split("/")[0];
    if (staffSlug) {
      return {
        mode: "website",
        role: "website",
        websitePage: "staff-details",
        websiteSlug: decodeURIComponent(staffSlug),
        staffInitialPath: "/staff/dashboard",
        openLoginModal: false,
      };
    }
  }

  if (pathname.startsWith("/departments/")) {
    const deptSlug = pathname.slice("/departments/".length).split("/")[0];
    if (deptSlug) {
      return {
        mode: "website",
        role: "website",
        websitePage: "department-details",
        websiteSlug: decodeURIComponent(deptSlug),
        staffInitialPath: "/staff/dashboard",
        openLoginModal: false,
      };
    }
  }

  const slug = pathname === "/" ? "home" : pathname.slice(1);
  if (WEBSITE_PAGES.has(slug)) {
    return {
      mode: "website",
      role: "website",
      websitePage: slug,
      staffInitialPath: "/staff/dashboard",
      openLoginModal: false,
    };
  }

  return {
    mode: "website",
    role: "website",
    websitePage: "not-found",
    staffInitialPath: "/staff/dashboard",
    openLoginModal: false,
  };
}


function GlobalPortalSwitcherWrapper({
  navigateToPortal,
  navigateToWebsite,
}: {
  navigateToPortal: (target: string) => void;
  navigateToWebsite: (page: string, openLoginModal?: boolean) => void;
}) {
  const ctx = usePortalShellContext();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (ctx?.isSwitcherOpen) {
          ctx.closeSwitcher();
        } else {
          ctx?.openSwitcher();
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [ctx]);

  if (!ctx) return null;

  return (
    <GlobalPortalSwitcherModal
      isOpen={ctx.isSwitcherOpen}
      onClose={ctx.closeSwitcher}
      currentRole={ctx.currentRole ?? "website"}
      onSelectRole={(role) => {
        ctx.closeSwitcher();
        if (role === "website") {
          navigateToWebsite("home", false);
        } else {
          navigateToPortal(role);
        }
      }}
    />
  );
}

export default function App() {
  const [route, setRoute] = useState<RouteState>(() => parseLocationToRoute());

  const pushUrl = useCallback((url: string, nextState: RouteState) => {
    setRoute(nextState);
    if (typeof window !== "undefined") {
      const current = `${window.location.pathname}${window.location.search}`;
      if (current !== url) {
        window.history.pushState({}, "", url);
      }
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      setRoute(parseLocationToRoute());
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const navigateToWebsite = useCallback(
    (page = "home", openLogin = false) => {
      const targetUrl = openLogin
        ? "/portal/login"
        : page === "home"
        ? "/"
        : `/${page}`;
      pushUrl(targetUrl, {
        mode: "website",
        role: "website",
        websitePage: page,
        staffInitialPath: "/staff/dashboard",
        openLoginModal: openLogin,
      });
    },
    [pushUrl]
  );

  const navigateToActivation = useCallback(
    (token?: string) => {
      const url = token
        ? `/activate-account?token=${encodeURIComponent(token)}`
        : "/activate-account";
      pushUrl(url, {
        mode: "activate",
        role: "website",
        websitePage: "home",
        staffInitialPath: "/staff/dashboard",
        openLoginModal: false,
        activationToken: token,
      });
    },
    [pushUrl]
  );

  const navigateToPortal = useCallback(
    (target: string, staffRoleOverride?: StaffRole) => {
      if (target === "website") {
        navigateToWebsite("home", false);
        return;
      }
      if (target === "student-login" || target === "/portal/student/login") {
        pushUrl("/portal/student/login", {
          mode: "student-login",
          role: "website",
          websitePage: "home",
          staffInitialPath: "/staff/dashboard",
          openLoginModal: false,
        });
        return;
      }
      if (target === "portal-login" || target === "/portal/login") {
        pushUrl("/portal/login", {
          mode: "login",
          role: "website",
          websitePage: "home",
          staffInitialPath: "/staff/dashboard",
          openLoginModal: false,
        });
        return;
      }
      if (target === "/portal/forgot-password") {
        pushUrl("/portal/forgot-password", {
          mode: "forgot-password",
          role: "website",
          websitePage: "home",
          staffInitialPath: "/staff/dashboard",
          openLoginModal: false,
        });
        return;
      }
      if (target === "/portal/reset-password") {
        pushUrl("/portal/reset-password", {
          mode: "reset-password",
          role: "website",
          websitePage: "home",
          staffInitialPath: "/staff/dashboard",
          openLoginModal: false,
        });
        return;
      }
      if (target === "/portal/change-password") {
        pushUrl("/portal/change-password", {
          mode: "change-password",
          role: "website",
          websitePage: "home",
          staffInitialPath: "/staff/dashboard",
          openLoginModal: false,
        });
        return;
      }
      if (target === "/portal/verify-email") {
        pushUrl("/portal/verify-email", {
          mode: "verify-email",
          role: "website",
          websitePage: "home",
          staffInitialPath: "/staff/dashboard",
          openLoginModal: false,
        });
        return;
      }
      if (target === "/portal/complete-profile") {
        pushUrl("/portal/complete-profile", {
          mode: "complete-profile",
          role: "website",
          websitePage: "home",
          staffInitialPath: "/staff/dashboard",
          openLoginModal: false,
        });
        return;
      }
      if (target === "/portal/dashboard" || target === "/portal") {
        pushUrl("/portal/dashboard", {
          mode: "portal-redirect",
          role: "website",
          websitePage: "home",
          staffInitialPath: "/staff/dashboard",
          openLoginModal: false,
        });
        return;
      }
      if (target === "/portal/security") {
        pushUrl("/portal/security", {
          mode: "security",
          role: "website",
          websitePage: "home",
          staffInitialPath: "/staff/security",
          openLoginModal: false,
        });
        return;
      }
      if (target === "activate-account") {
        navigateToActivation();
        return;
      }
      if (target === "manual-registration") {
        pushUrl("/portal/admin/users/manual-registration", {
          mode: "portal",
          role: "staff",
          websitePage: "home",
          staffInitialPath: "/staff/admin/users/manual-registration",
          authenticatedStaffRole: staffRoleOverride,
          openLoginModal: false,
        });
        return;
      }

      if (target.startsWith("/portal/student")) {
        const cleanTarget = target.replace(/\/+$/, "") || "/portal/student";
        pushUrl(cleanTarget, {
          mode: "portal",
          role: "student",
          websitePage: "home",
          staffInitialPath: "/staff/dashboard",
          studentInitialSection: resolveStudentSectionFromPath(cleanTarget),
          authenticatedStaffRole: staffRoleOverride,
          openLoginModal: false,
        });
        return;
      }

      const normalized = target.startsWith("/portal/")
        ? target.slice("/portal/".length).split("/")[0]
        : target;

      const role = PORTAL_ROLES.has(normalized as PortalRole)
        ? (normalized as PortalRole)
        : "website";
      if (role === "website") {
        navigateToWebsite("home", false);
        return;
      }

      pushUrl(`/portal/${role}`, {
        mode: "portal",
        role,
        websitePage: "home",
        staffInitialPath: "/staff/dashboard",
        studentInitialSection: role === "student" ? "dashboard" : undefined,
        authenticatedStaffRole: staffRoleOverride,
        openLoginModal: false,
      });
    },
    [navigateToActivation, navigateToWebsite, pushUrl]
  );

  const renderShellPortalBody = (role: ShellRoleKey) => {
    switch (role) {
      case "catalogue":
        return <MasterFeatureCataloguePortal />;
      case "chatbot-admin":
        return <ChatbotAdminPortal />;
      case "ai-governance":
        return <AIGovernancePortal />;
      case "generator":
        return <RegistrationGeneratorPortal />;
      case "registrar":
        return <RegistrarPortal onSwitchPortal={(r) => navigateToPortal(r)} />;
      case "finance":
        return <FinancePortal onSwitchPortal={(r) => navigateToPortal(r)} />;
      case "library":
        return <LibraryPortal onSwitchPortal={(r) => navigateToPortal(r)} />;
      case "examination":
        return <ExaminationPortal />;
      case "admissions":
        return <AdmissionsPortal onSwitchPortal={(r) => navigateToPortal(r)} />;
      case "hostels":
        return <HostelsServicesPortal />;
      case "hr":
        return <HRStaffPortal />;
      case "community":
        return <ElectionsCommunityPortal />;
      case "engagement":
        return <EngagementHubPortal />;
      case "quality-reports":
        return <QualityReportsPortal />;
      case "ai-support":
        return <AISupportCentrePortal />;
      case "campus-services":
        return <CampusServicesPortal />;
      case "staff-users":
        return <StaffUserManagementPage />;
    }
  };

  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <PortalShellProvider
            currentRole={route.role}
            onRoleChange={(role) => {
              if (role === "website") {
                navigateToWebsite("home", false);
              } else {
                navigateToPortal(role);
              }
            }}
          >
            <div className="min-h-screen bg-[#F4F7FB] dark:bg-[#0b1424] text-[#102D50] dark:text-slate-100 flex flex-col font-sans transition-colors">
            <ScrollProgressBar />

            <div className="flex-1">
              {route.mode === "activate" ? (
                <ActivateAccountPage
                  initialToken={route.activationToken}
                  onNavigateToLogin={() => navigateToPortal("portal-login")}
                  onNavigateHome={() => navigateToWebsite("home", false)}
                />
              ) : route.mode === "student-login" ? (
                <StudentLoginPage
                  onSuccessRedirect={(dest, userRole) => {
                    const upperRole = userRole.toUpperCase() as StaffRole;
                    const staffRole = STAFF_ACCOUNTS[upperRole] ? upperRole : undefined;
                    navigateToPortal(dest, staffRole);
                  }}
                  onNavigateForgotPassword={() => navigateToPortal("/portal/forgot-password")}
                  onNavigateActivate={() => navigateToActivation()}
                  onNavigateApply={() => navigateToWebsite("apply", false)}
                  onNavigateHome={() => navigateToWebsite("home", false)}
                  onNavigatePrivacy={() => navigateToWebsite("privacy-policy", false)}
                  onNavigateTerms={() => navigateToWebsite("terms", false)}
                  onNavigateContact={() => navigateToWebsite("contact", false)}
                  onNavigateUnifiedLogin={() => navigateToPortal("portal-login")}
                />
              ) : route.mode === "login" ? (
                <PortalLoginPage
                  onSuccessRedirect={(dest, userRole) => {
                    const upperRole = userRole.toUpperCase() as StaffRole;
                    const staffRole = STAFF_ACCOUNTS[upperRole] ? upperRole : undefined;
                    navigateToPortal(dest, staffRole);
                  }}
                  onNavigateForgotPassword={() => navigateToPortal("/portal/forgot-password")}
                  onNavigateActivate={() => navigateToActivation()}
                  onNavigateApply={() => navigateToWebsite("apply", false)}
                  onNavigateHome={() => navigateToWebsite("home", false)}
                  onNavigatePrivacy={() => navigateToWebsite("privacy-policy", false)}
                  onNavigateTerms={() => navigateToWebsite("terms", false)}
                  onNavigateContact={() => navigateToWebsite("contact", false)}
                />
              ) : route.mode === "forgot-password" ? (
                <ForgotPasswordPage onBackToLogin={() => navigateToPortal("portal-login")} />
              ) : route.mode === "reset-password" ? (
                <ResetPasswordPage
                  initialToken={route.resetToken}
                  onBackToLogin={() => navigateToPortal("portal-login")}
                />
              ) : route.mode === "change-password" ? (
                <ProtectedRoute
                  allowPasswordChange
                  allowProfileCompletion
                  onRedirect={(dest) => navigateToPortal(dest)}
                  onNavigateHome={() => navigateToWebsite("home", false)}
                >
                  <ChangePasswordPage
                    onNavigate={(dest) => navigateToPortal(dest)}
                    onNavigateHome={() => navigateToWebsite("home", false)}
                  />
                </ProtectedRoute>
              ) : route.mode === "verify-email" ? (
                <ProtectedRoute
                  allowEmailVerification
                  allowProfileCompletion
                  onRedirect={(dest) => navigateToPortal(dest)}
                  onNavigateHome={() => navigateToWebsite("home", false)}
                >
                  <VerifyEmailPage
                    onNavigate={(dest) => navigateToPortal(dest)}
                    onNavigateHome={() => navigateToWebsite("home", false)}
                  />
                </ProtectedRoute>
              ) : route.mode === "complete-profile" ? (
                <ProtectedRoute
                  allowProfileCompletion
                  onRedirect={(dest) => navigateToPortal(dest)}
                  onNavigateHome={() => navigateToWebsite("home", false)}
                >
                  <CompleteProfilePage
                    onNavigate={(dest) => navigateToPortal(dest)}
                    onNavigateHome={() => navigateToWebsite("home", false)}
                  />
                </ProtectedRoute>
              ) : route.mode === "portal-redirect" ? (
                <PortalRedirect onRedirect={(dest) => navigateToPortal(dest)} />
              ) : route.mode === "security" ? (
                <ProtectedRoute
                  onRedirect={(dest) => navigateToPortal(dest)}
                  onNavigateHome={() => navigateToWebsite("home", false)}
                >
                  <div className="mx-auto max-w-6xl p-4 md:p-8 space-y-4">
                    <div className="flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => navigateToPortal("/portal/dashboard")}
                        className="min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold"
                      >
                        Return to Workspace
                      </button>
                      <button
                        type="button"
                        onClick={() => navigateToWebsite("home", false)}
                        className="min-h-[44px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold"
                      >
                        College Website
                      </button>
                    </div>
                    <AccountSecurityPage />
                  </div>
                </ProtectedRoute>
              ) : route.mode === "sis-detail" && route.sisStudentId ? (
                <div className="mx-auto max-w-6xl p-4 md:p-8">
                  <StudentProfileDetailPage
                    studentId={route.sisStudentId}
                    onBack={() => navigateToPortal("staff")}
                  />
                </div>
              ) : route.mode === "website" || route.role === "website" ? (
                <PublicWebsite
                  initialPage={route.websitePage}
                  initialSlug={route.websiteSlug}
                  initialToken={route.websiteToken}
                  initialPortalModalOpen={route.openLoginModal}
                  onPageChange={(page, slug, token) => {
                    const targetUrl =
                      page === "home"
                        ? "/"
                        : page === "events-calendar"
                        ? "/events/calendar"
                        : page === "events-verify-ticket"
                        ? "/events/verify-ticket"
                        : page === "staff-details" && slug
                        ? `/our-staff/${encodeURIComponent(slug)}`
                        : page === "department-details" && slug
                        ? `/departments/${encodeURIComponent(slug)}`
                        : page === "event-details" && slug
                        ? `/events/${encodeURIComponent(slug)}`
                        : page === "event-register" && slug
                        ? `/events/register/${encodeURIComponent(slug)}`
                        : page === "event-confirmation" && slug
                        ? `/events/my-registration/${encodeURIComponent(slug)}${
                            token ? `?token=${encodeURIComponent(token)}` : ""
                          }`
                        : `/${page}`;
                    if (
                      typeof window !== "undefined" &&
                      `${window.location.pathname}${window.location.search}` !== targetUrl
                    ) {
                      window.history.pushState({}, "", targetUrl);
                    }
                  }}
                  onSwitchToERP={(target) => navigateToPortal(target)}
                  onLaunchStudentDashboard={() => navigateToPortal("student")}
                />
              ) : route.role === "student" ? (
                <StudentDashboard
                  initialSection={route.studentInitialSection}
                  onSectionPathChange={(targetPath) => {
                    if (
                      typeof window !== "undefined" &&
                      window.location.pathname !== targetPath
                    ) {
                      window.history.pushState({}, "", targetPath);
                    }
                  }}
                  onSwitchPortal={(role) => navigateToPortal(role)}
                  onLogout={() => navigateToWebsite("home", false)}
                />
              ) : route.role === "staff" ? (
                <StaffPortal
                  initialRole={route.authenticatedStaffRole}
                  initialPath={route.staffInitialPath}
                  onSwitchPortal={(role) => navigateToPortal(role)}
                  onOpenActivationPage={(token) => navigateToActivation(token)}
                  onOpenPublicPreview={(publicPath) => {
                    if (publicPath === "/events/calendar") {
                      pushUrl(publicPath, {
                        mode: "website",
                        role: "website",
                        websitePage: "events-calendar",
                        staffInitialPath: "/staff/dashboard",
                        openLoginModal: false,
                      });
                      return;
                    }
                    if (publicPath === "/events/verify-ticket") {
                      pushUrl(publicPath, {
                        mode: "website",
                        role: "website",
                        websitePage: "events-verify-ticket",
                        staffInitialPath: "/staff/dashboard",
                        openLoginModal: false,
                      });
                      return;
                    }
                    if (publicPath.startsWith("/our-staff/")) {
                      const slug = publicPath.slice("/our-staff/".length);
                      pushUrl(publicPath, {
                        mode: "website",
                        role: "website",
                        websitePage: "staff-details",
                        websiteSlug: decodeURIComponent(slug),
                        staffInitialPath: "/staff/dashboard",
                        openLoginModal: false,
                      });
                      return;
                    }
                    if (publicPath.startsWith("/departments/")) {
                      const slug = publicPath.slice("/departments/".length);
                      pushUrl(publicPath, {
                        mode: "website",
                        role: "website",
                        websitePage: "department-details",
                        websiteSlug: decodeURIComponent(slug),
                        staffInitialPath: "/staff/dashboard",
                        openLoginModal: false,
                      });
                      return;
                    }
                    if (publicPath.startsWith("/events/")) {
                      const slug = publicPath.slice("/events/".length);
                      pushUrl(publicPath, {
                        mode: "website",
                        role: "website",
                        websitePage: "event-details",
                        websiteSlug: decodeURIComponent(slug),
                        staffInitialPath: "/staff/dashboard",
                        openLoginModal: false,
                      });
                      return;
                    }
                    navigateToWebsite(publicPath.replace(/^\//, "") || "home", false);
                  }}
                  onLogout={() => navigateToWebsite("home", false)}
                />
              ) : route.role === "lecturer" ? (
                <LecturerPortal
                  onLogout={() => navigateToWebsite("home", false)}
                  onSwitchPortal={(role) => navigateToPortal(role)}
                />
              ) : (
                <UserPortalShell
                  config={getPortalShellConfig(route.role as ShellRoleKey)}
                  onSwitchPortal={(role) => navigateToPortal(role)}
                  onLogout={() => navigateToWebsite("home", false)}
                >
                  {renderShellPortalBody(route.role as ShellRoleKey)}
                </UserPortalShell>
              )}
            </div>

            <ScrollToTopButton lifted={route.mode === "website"} />
            </div>
            <GlobalPortalSwitcherWrapper
              navigateToPortal={navigateToPortal}
              navigateToWebsite={navigateToWebsite}
            />
          </PortalShellProvider>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
```


---

## `src/data/college.ts`

```typescript
/**
 * HI-TECH College Institutional Data & Course Catalogue
 * Approved TVET Kenya Institutional Dataset
 */

import { CourseProgramme, NewsArticle } from '../types';

export interface CollegeInfo {
  name: string;
  shortName: string;
  tagline: string;
  motto: string;
  established: number;
  accreditation: string[];
  registrationNumber: string; // Institutional TVETA Reg
  headquarters: {
    address: string;
    city: string;
    country: string;
    postalCode: string;
  };
  contacts: {
    mainPhone: string;
    admissionsPhone: string;
    studentSupportPhone: string;
    financePhone: string;
    email: string;
    admissionsEmail: string;
    supportEmail: string;
  };
  socialLinks: {
    facebook: string;
    twitter: string;
    linkedin: string;
    youtube: string;
    instagram: string;
  };
  stats: {
    studentsEnrolled: number;
    graduatesPlaced: number;
    academicProgrammes: number;
    modernLabsCount: number;
    qualifiedFaculty: number;
    partnerIndustries: number;
    knecCdaccPassRate: number;
  };
  campuses: {
    name: string;
    type: string;
    address: string;
    phone: string;
    email: string;
  }[];
}

export const COLLEGE_INFO: CollegeInfo = {
  name: "HI-TECH College of Technology & Applied Sciences",
  shortName: "HI-TECH College",
  tagline: "Empowering Next-Generation Digital Innovators & Leaders",
  motto: "Excellence in Technology, Skill & Innovation",
  established: 2012,
  accreditation: [
    "TVETA / ACC / 0482 / 2026 (Fully Registered & Accredited)",
    "TVET CDACC Approved Assessment & CBT Examination Centre",
    "KNEC Examination Centre 2040182",
    "KASNEB Accredited Tuition & Computer Examination Centre",
    "NITA Registered Training Provider"
  ],
  registrationNumber: "TVETA/PUBLIC/0291/2026",
  headquarters: {
    address: "HI-TECH Academic Towers, Haile Selassie Avenue",
    city: "Nairobi",
    country: "Kenya",
    postalCode: "P.O. Box 48291 - 00100 GPO"
  },
  contacts: {
    mainPhone: "+254 (0) 20 780 1200",
    admissionsPhone: "+254 712 345 678",
    studentSupportPhone: "+254 798 112 233",
    financePhone: "+254 722 890 011",
    email: "info@hitech.ac.ke",
    admissionsEmail: "admissions@hitech.ac.ke",
    supportEmail: "studenthelp@hitech.ac.ke"
  },
  socialLinks: {
    facebook: "https://facebook.com/hitechcollegeke",
    twitter: "https://twitter.com/hitechcollege",
    linkedin: "https://linkedin.com/school/hitech-college-kenya",
    youtube: "https://youtube.com/c/HiTechCollegeOfficial",
    instagram: "https://instagram.com/hitechcollege"
  },
  stats: {
    studentsEnrolled: 4850,
    graduatesPlaced: 12400,
    academicProgrammes: 42,
    modernLabsCount: 38,
    qualifiedFaculty: 165,
    partnerIndustries: 180,
    knecCdaccPassRate: 98.4
  },
  campuses: [
    {
      name: "Nairobi Main Campus",
      type: "Main Academic & Research Centre",
      address: "HI-TECH Academic Towers, Haile Selassie Avenue, Nairobi CBD",
      phone: "+254 712 345 678",
      email: "nairobi@hitech.ac.ke"
    },
    {
      name: "Westlands Technology Park Campus",
      type: "AI & Innovation Hub",
      address: "Waiyaki Way, Next to Parklands Exchange, Westlands",
      phone: "+254 720 987 654",
      email: "westlands@hitech.ac.ke"
    },
    {
      name: "Eldoret Tech Campus",
      type: "Regional Campus",
      address: "Oginga Odinga Street, Zion Mall Commercial Complex, Eldoret",
      phone: "+254 733 456 789",
      email: "eldoret@hitech.ac.ke"
    },
    {
      name: "Mombasa Coastal Campus",
      type: "Maritime & Applied Computing",
      address: "Moi Avenue, Opposite Treasury Square, Mombasa",
      phone: "+254 722 334 455",
      email: "mombasa@hitech.ac.ke"
    }
  ]
};

export const COURSES_CATALOGUE: CourseProgramme[] = [
  {
    id: "dict-001",
    code: "DICT-L6",
    title: "Diploma in Information Communication Technology (DICT)",
    department: "School of Computing & Informatics",
    level: "Diploma",
    duration: "2 Years (6 Trimesters)",
    intake: ["January", "May", "September"],
    mode: ["Full-time", "Part-time", "Evening"],
    minimumRequirements: "KCSE Mean Grade C- (Minus) or Certificate in ICT Level 5",
    examiningBody: "TVET CDACC",
    tuitionPerTerm: 24500,
    featured: true,
    overview: "Comprehensive competency-based qualification covering full-stack web and mobile development, database administration, networking infrastructure, cybersecurity fundamentals, and enterprise IT management.",
    careerOpportunities: [
      "Full-Stack Web Developer",
      "Network Administrator",
      "Database Administrator (DBA)",
      "IT Support Specialist",
      "Cloud Solutions Associate"
    ],
    keyModules: [
      "Object-Oriented Programming (Java & Python)",
      "Relational & Distributed Database Design (PostgreSQL/SQL)",
      "Computer Networks & Cisco Routing Essentials",
      "Web Applications Development (React & Node.js)",
      "Mobile Applications Development (Android/Kotlin)",
      "Industrial Attachment & Capstone Project"
    ]
  },
  {
    id: "cict-002",
    code: "CICT-L5",
    title: "Certificate in Information Communication Technology (CICT)",
    department: "School of Computing & Informatics",
    level: "Certificate",
    duration: "1 Year (3 Trimesters)",
    intake: ["January", "May", "September"],
    mode: ["Full-time", "Evening"],
    minimumRequirements: "KCSE Mean Grade D (Plain) or equivalent recognized qualification",
    examiningBody: "TVET CDACC",
    tuitionPerTerm: 18500,
    featured: true,
    overview: "Fast-track technical foundation equipping trainees with practical computer maintenance, hardware diagnostics, network cabling, responsive web design, and office IT systems administration.",
    careerOpportunities: [
      "ICT Technical Assistant",
      "Computer Hardware Technician",
      "Helpdesk & Service Support Officer",
      "Junior Front-End Web Designer"
    ],
    keyModules: [
      "Computer Hardware Maintenance & Troubleshooting",
      "Operating Systems Installation & Configuration",
      "Basic Computer Networking & Cabling",
      "Web Design Essentials (HTML5, CSS3, JavaScript)",
      "Business Communication & Digital Literacy"
    ]
  },
  {
    id: "aiml-003",
    code: "AIML-L6",
    title: "Diploma in Artificial Intelligence & Machine Learning",
    department: "School of Computing & Informatics",
    level: "Diploma",
    duration: "2 Years (6 Trimesters)",
    intake: ["January", "May", "September"],
    mode: ["Full-time", "Part-time", "Online"],
    minimumRequirements: "KCSE Mean Grade C (Plain) with C in Mathematics or Physics",
    examiningBody: "HI-TECH",
    tuitionPerTerm: 32000,
    featured: true,
    overview: "Pioneering industry curriculum focused on data science, deep neural networks, computer vision, natural language processing, predictive analytics, and enterprise model deployment using Python, PyTorch, and TensorFlow.",
    careerOpportunities: [
      "AI/ML Junior Engineer",
      "Data Analyst & Visualizer",
      "Machine Learning Operations (MLOps) Specialist",
      "Automation & Robotics Developer"
    ],
    keyModules: [
      "Applied Mathematics & Linear Algebra for Data Science",
      "Python Data Science Stack (NumPy, Pandas, Scikit-Learn)",
      "Deep Learning Architectures (TensorFlow & PyTorch)",
      "Computer Vision & Speech Processing",
      "Large Language Models & Generative AI Applications",
      "Applied AI Ethics, Governance & Final Thesis"
    ]
  },
  {
    id: "dbm-004",
    code: "DBM-L6",
    title: "Diploma in Business Management",
    department: "School of Business Studies",
    level: "Diploma",
    duration: "2 Years (6 Trimesters)",
    intake: ["January", "May", "September"],
    mode: ["Full-time", "Evening", "Online"],
    minimumRequirements: "KCSE Mean Grade C- (Minus) or Certificate in Business Management",
    examiningBody: "KNEC",
    tuitionPerTerm: 22000,
    featured: true,
    overview: "Dynamic management training focusing on modern strategic planning, supply chain logistics, organizational leadership, marketing strategy, entrepreneurship, and digital commerce operations.",
    careerOpportunities: [
      "Business Operations Executive",
      "Office Administrator",
      "Sales & Marketing Manager",
      "Supply Chain Coordinator",
      "Enterprise Consultant"
    ],
    keyModules: [
      "Principles & Practice of Modern Management",
      "Financial Accounting & Cost Analysis",
      "Strategic Marketing & Digital Channels",
      "Business Law & Commercial Contracts",
      "Operations & Supply Chain Logistics"
    ]
  },
  {
    id: "cpa-005",
    code: "CPA-PRO",
    title: "Accounting & Finance (KASNEB - CPA / ATD)",
    department: "School of Business Studies",
    level: "Professional",
    duration: "1.5 - 2 Years (Flexible modules)",
    intake: ["January", "July"],
    mode: ["Full-time", "Part-time", "Evening"],
    minimumRequirements: "KCSE Mean Grade C+ (Plus) with C+ in Mathematics & English",
    examiningBody: "KASNEB",
    tuitionPerTerm: 26000,
    featured: false,
    overview: "Rigorous professional accounting certification preparing candidates for high-level roles in auditing, corporate taxation, forensic accounting, investment appraisal, and statutory compliance.",
    careerOpportunities: [
      "Certified Public Accountant (CPA)",
      "Internal & External Auditor",
      "Tax Consultant & Compliance Officer",
      "Financial Controller",
      "Treasury Manager"
    ],
    keyModules: [
      "Financial Accounting & Reporting",
      "Management Accounting & Cost Control",
      "Taxation Law & Practice",
      "Auditing, Assurance & Ethics",
      "Advanced Corporate Finance"
    ]
  },
  {
    id: "pack-006",
    code: "COMP-F01",
    title: "Certificate in Computer Packages & Digital Literacy",
    department: "School of Computing & Informatics",
    level: "Short Course",
    duration: "6 Weeks (Intensive Hands-on)",
    intake: ["Monthly (Rolling Basis)"],
    mode: ["Full-time", "Part-time", "Evening"],
    minimumRequirements: "Open to all students, school leavers, and working professionals",
    examiningBody: "NITA",
    tuitionPerTerm: 6500,
    featured: false,
    overview: "Industry standard digital fluency programme covering modern office productivity suites, cloud computing, cybersecurity awareness, and AI workplace productivity tools.",
    careerOpportunities: [
      "Data Entry Specialist",
      "Administrative Assistant",
      "Front Office Executive",
      "Customer Service Representative"
    ],
    keyModules: [
      "Introduction to Operating Systems & File Management",
      "Advanced Word Processing (MS Word / Google Docs)",
      "Spreadsheet Analysis & Pivot Tables (MS Excel)",
      "Digital Presentations (PowerPoint)",
      "Internet Research, Email Etiquette & Cloud Storage",
      "AI Tools for Productivity & Workplace Automation"
    ]
  },
  {
    id: "cyber-007",
    code: "CYBER-L6",
    title: "Diploma in Cyber Security & Forensic Computing",
    department: "School of Computing & Informatics",
    level: "Diploma",
    duration: "2 Years (6 Trimesters)",
    intake: ["January", "May", "September"],
    mode: ["Full-time", "Evening"],
    minimumRequirements: "KCSE Mean Grade C (Plain) with C in Mathematics or Physics",
    examiningBody: "TVET CDACC",
    tuitionPerTerm: 28500,
    featured: false,
    overview: "Specialized defensive and offensive cybersecurity curriculum covering threat intelligence, vulnerability assessment, penetration testing, SIEM monitoring, and digital evidence handling.",
    careerOpportunities: [
      "Cybersecurity Analyst (SOC Tier 1 & 2)",
      "Penetration Tester / Ethical Hacker",
      "Digital Forensics Investigator",
      "Information Security Auditor"
    ],
    keyModules: [
      "Network Protocols, Routing & Packet Analysis",
      "Linux System Administration & Bash Scripting",
      "Vulnerability Scanning & Penetration Testing",
      "Cryptography & Secure Communications",
      "Security Incident & Event Management (SIEM)"
    ]
  },
  {
    id: "elec-008",
    code: "ELEC-L6",
    title: "Diploma in Electrical & Electronics Engineering (Power Option)",
    department: "School of Engineering",
    level: "Diploma",
    duration: "2.5 Years (7 Trimesters)",
    intake: ["January", "May"],
    mode: ["Full-time"],
    minimumRequirements: "KCSE Mean Grade C- (Minus) with C- in Mathematics & Physics",
    examiningBody: "KNEC",
    tuitionPerTerm: 25000,
    featured: false,
    overview: "Hands-on engineering programme training technicians in electrical power generation, transmission, industrial automation, programmable logic controllers (PLCs), and solar photovoltaic installations.",
    careerOpportunities: [
      "Electrical Maintenance Engineer",
      "Solar PV Certified Installer",
      "Industrial Automation Technician",
      "Power Distribution Inspector"
    ],
    keyModules: [
      "Electrical Circuit Analysis & Measurements",
      "Electrical Power Systems & High-Voltage Substations",
      "Industrial Machines & Control Circuits",
      "Programmable Logic Controllers (PLC) & SCADA",
      "Solar PV Design & Energy Efficiency Auditing"
    ]
  }
];

export const NEWS_AND_EVENTS: NewsArticle[] = [
  {
    id: "news-001",
    title: "HI-TECH College Signs National Digital Talent Pipeline Partnership with TVETA",
    summary: "New industry initiative will fund 500 scholarships for high-demand AI, Cloud, and Cybersecurity diploma programmes across all four campuses.",
    content: "The Technical and Vocational Education and Training Authority (TVETA) has formally accredited and partnered with HI-TECH College to spearhead the 2026 National Digital Talent Initiative. Under this memorandum of understanding, industry partners will co-fund practical training labs, certification vouchers, and 6-month guaranteed paid internships for eligible students.",
    category: "Academics",
    publishedDate: "2026-10-24",
    author: "Registrar of Academic Affairs",
    readTime: "4 min read",
    isImportant: true
  },
  {
    id: "news-002",
    title: "May 2026 Intake Applications Now Open: Early Bird Registration & Portal Access",
    summary: "Prospective applicants can submit credentials online, receive an instant admission reference, and activate their student portal within 24 hours.",
    content: "Applications for the upcoming May 2026 intake across all TVET CDACC, KNEC, and KASNEB courses are officially open. Students who apply online via the website will receive their official Admission Offer letter and automatic student registration number generation for immediate portal access.",
    category: "Admissions",
    publishedDate: "2026-10-18",
    author: "Admissions Directorate",
    readTime: "3 min read",
    isImportant: true
  },
  {
    id: "news-003",
    title: "HI-TECH Robotics & AI Club Wins East Africa University Innovation Challenge",
    summary: "Students designed an autonomous agricultural drone equipped with computer vision for crop disease detection and soil moisture mapping.",
    content: "A multidisciplinary team of diploma students from the School of Computing and School of Engineering clinched 1st Place at the East Africa Tech Expo held at KICC Nairobi. The prototype utilizes edge AI and IoT sensors to monitor crop health in real-time.",
    category: "Research",
    publishedDate: "2026-09-30",
    author: "Student Affairs & Innovation Hub",
    readTime: "5 min read",
    isImportant: false
  },
  {
    id: "news-004",
    title: "Official 14th Graduation Ceremony Scheduled for December 4th, 2026",
    summary: "Graduands are advised to verify their academic clearance status and fee balances via the Student Portal before the November 15th deadline.",
    content: "The Senate of HI-TECH College wishes to notify all eligible candidates for the 14th Congregation for the Award of Diplomas and Certificates that the ceremony will be held at the Main Sports Grounds, Nairobi Main Campus. All clearance is strictly handled digitally through the Student Portal.",
    category: "Events",
    publishedDate: "2026-09-12",
    author: "Academic Registrar",
    readTime: "3 min read",
    isImportant: true
  }
];

export const FAQS_LIST = [
  {
    question: "How do I access and log into the Student Portal?",
    answer: "Every admitted student at HI-TECH College receives an authentic Student Registration Number (e.g. HCA/STU/2026/001). To access your portal: 1) Click the 'Student Portal' button in the top navigation bar of this website; 2) Enter your Registration Number and password; 3) Instantly access your registered units, semester timetables, fee balances with M-Pesa STK push, digital library books, and exam transcripts."
  },
  {
    question: "How do I get my Student Registration Number if I am a new student?",
    answer: "When you apply online via the website or at our Admissions Office, our Central Registration Number Generator automatically assigns your official institutional number (e.g., HCA/STU/2026/001). This number is printed on your official Letter of Admission and sent via SMS and email alongside your default portal PIN."
  },
  {
    question: "What are the entry requirements for Diploma and Certificate courses?",
    answer: "For Diploma courses examined by TVET CDACC / KNEC, the general minimum requirement is KCSE C- (Minus) or a relevant Level 5 Certificate. For Certificate courses, the minimum requirement is KCSE D (Plain) or D- (Minus). Short courses such as Computer Packages are open to all students."
  },
  {
    question: "How can I pay my college tuition and examination fees?",
    answer: "All fee payments are integrated with our automated Finance Portal. You can initiate an M-Pesa STK push directly inside the Student Portal or pay via Paybill 400222 (Account: Your Student Reg No, e.g. HCA/STU/2026/001). Receipts are generated automatically and reflect on your portal account within seconds."
  },
  {
    question: "Are HI-TECH College certificates recognized by government and employers?",
    answer: "Yes, 100%. HI-TECH College is fully accredited by the Technical and Vocational Education and Training Authority (TVETA). Our programmes are examined by national statutory bodies including TVET CDACC, KNEC, KASNEB, and NITA, making all graduates eligible for public and private sector employment."
  },
  {
    question: "Can I study online or in the evening while working?",
    answer: "Yes. We offer flexible study schedules including full-time weekday classes, evening sessions (5:30 PM - 8:00 PM), Saturday executive classes, and blended distance learning supported by our 24/7 Digital LMS Portal."
  }
];

export const DOWNLOADABLE_RESOURCES = [
  {
    id: "res-00",
    title: "Master Feature Blueprint & Architectural Catalogue (REF: HCA/SPEC/2026/DOC-001)",
    category: "Institutional Governance",
    fileType: "PDF",
    size: "6.4 MB",
    description: "Complete 47 functional modules, 63 CBT question types, 32 RBAC roles, 22 phases, and KES 400K valuation breakdown."
  },
  {
    id: "res-01",
    title: "HI-TECH College Complete Prospectus 2026/2027",
    category: "Admissions",
    fileType: "PDF",
    size: "4.8 MB",
    description: "Detailed course directory, entry qualifications, fee schedules, and campus facilities."
  },
  {
    id: "res-02",
    title: "2026 Academic Calendar & Trimester Timetables",
    category: "Academic Operations",
    fileType: "PDF",
    size: "1.2 MB",
    description: "Official schedule of semester dates, exam weeks, graduation deadlines, and recess."
  },
  {
    id: "res-03",
    title: "Student Handbook & Code of Conduct",
    category: "Student Services",
    fileType: "PDF",
    size: "2.1 MB",
    description: "Institutional regulations, examination rules, library access policies, and student rights."
  },
  {
    id: "res-04",
    title: "Fee Payment Structure & Bank Account Matrix",
    category: "Finance",
    fileType: "PDF",
    size: "890 KB",
    description: "Tuition breakdowns per trimester, statutory fees, M-Pesa paybill details, and instalment policies."
  },
  {
    id: "res-05",
    title: "Course Registration Form (CRF-2026)",
    category: "Registrar",
    fileType: "PDF",
    size: "620 KB",
    description: "Manual course add/drop verification sheet for offline departmental records."
  }
];
```


---

## `src/index.css`

```css
@import "tailwindcss";
@custom-variant dark (&:where(.dark, .dark *));

:root {
  --hitech-navy: #102d50;
  --hitech-blue: #1769aa;
  --hitech-gold: #e8b44a;
  --hitech-red: #b83232;
  --hitech-cream: #f5ebdd;
  --hitech-bg: #f6f8fb;
  --surface: #ffffff;
  --surface-subtle: #f8fafc;
  --border-subtle: #e2e8f0;
  --text-primary: #102d50;
  --text-secondary: #475569;
  --skeleton-base: #e2e8f0;
  --skeleton-sheen: rgba(255, 255, 255, 0.72);
  --portal-bg: #f6f8fb;
  --portal-surface: #ffffff;
  --portal-surface-muted: #f8fafc;
  --portal-border: #e2e8f0;
  --portal-text: #102d50;
  --portal-text-muted: #475569;
  --portal-radius-sm: 8px;
  --portal-radius-md: 12px;
  --portal-radius-lg: 14px;
}

.dark {
  --surface: #111c31;
  --surface-subtle: #18253e;
  --border-subtle: #25334d;
  --text-primary: #f8fafc;
  --text-secondary: #cbd5e1;
  --skeleton-base: #1e293b;
  --skeleton-sheen: rgba(148, 163, 184, 0.16);
  --portal-bg: #0b1322;
  --portal-surface: #111c31;
  --portal-surface-muted: #18253e;
  --portal-border: #25334d;
  --portal-text: #f8fafc;
  --portal-text-muted: #cbd5e1;
}

@layer base {
  html {
    font-family: "Plus Jakarta Sans", ui-sans-serif, system-ui, sans-serif;
    scrollbar-gutter: stable;
    font-size: 16px;
  }

  html.text-scale-comfortable {
    font-size: 17px;
  }

  html.text-scale-large {
    font-size: 18px;
  }

  .dark body {
    background-color: #0b1424;
    color: #e2e8f0;
  }

  /* Universal keyboard focus indicator */
  :is(a, button, input, select, textarea, [tabindex]):focus-visible {
    outline: 2px solid #1769aa;
    outline-offset: 2px;
  }

  .dark :is(a, button, input, select, textarea, [tabindex]):focus-visible {
    outline-color: #60a5fa;
  }

  @media (prefers-reduced-motion: no-preference) {
    html:not(.reduce-motion) {
      scroll-behavior: smooth;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    *,
    *::before,
    *::after {
      animation-duration: 0.01ms !important;
      animation-iteration-count: 1 !important;
      transition-duration: 0.01ms !important;
      scroll-behavior: auto !important;
    }
  }

  html.reduce-motion *,
  html.reduce-motion *::before,
  html.reduce-motion *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }

  code,
  pre,
  .font-mono {
    font-family: "JetBrains Mono", ui-monospace, SFMono-Regular, monospace;
    font-variant-numeric: tabular-nums;
  }

  /* Consistent slim light scrollbar for tables and scrollable containers */
  * {
    scrollbar-width: thin;
    scrollbar-color: #cbd5e1 transparent;
  }

  *::-webkit-scrollbar {
    width: 7px;
    height: 7px;
  }

  *::-webkit-scrollbar-track {
    background: transparent;
  }

  *::-webkit-scrollbar-thumb {
    background-color: #cbd5e1;
    border-radius: 9999px;
    border: 2px solid transparent;
    background-clip: content-box;
  }

  *::-webkit-scrollbar-thumb:hover {
    background-color: #94a3b8;
  }
}

@layer utilities {
  .scrollview-y {
    overflow-y: auto;
    overflow-x: hidden;
    overscroll-behavior-y: contain;
    -webkit-overflow-scrolling: touch;
  }

  .scrollview-x {
    overflow-x: auto;
    overflow-y: hidden;
    overscroll-behavior-x: contain;
    -webkit-overflow-scrolling: touch;
  }

  .scrollview-both {
    overflow: auto;
    overscroll-behavior: contain;
    -webkit-overflow-scrolling: touch;
  }

  .scrollview-snap-x {
    scroll-snap-type: x proximity;
  }

  .scrollview-snap-item {
    scroll-snap-align: start;
  }

  .scrollview-clean {
    scrollbar-width: none;
    -ms-overflow-style: none;
  }

  .scrollview-clean::-webkit-scrollbar {
    display: none;
  }

  /* Custom dark-surface scrollbars for deep-navy sidebars and dark containers */
  .scrollview-dark {
    overscroll-behavior: contain;
    -webkit-overflow-scrolling: touch;
    scrollbar-width: thin;
    scrollbar-color: rgba(147, 197, 253, 0.28) transparent;
  }

  .scrollview-dark::-webkit-scrollbar {
    width: 6px;
    height: 6px;
  }

  .scrollview-dark::-webkit-scrollbar-track {
    background: transparent;
  }

  .scrollview-dark::-webkit-scrollbar-thumb {
    background-color: rgba(147, 197, 253, 0.26);
    border-radius: 9999px;
    border: 1px solid transparent;
    background-clip: content-box;
  }

  .scrollview-dark::-webkit-scrollbar-thumb:hover {
    background-color: rgba(147, 197, 253, 0.48);
  }

  @keyframes hitech-skeleton-sweep {
    0% {
      transform: translateX(-100%);
    }
    100% {
      transform: translateX(100%);
    }
  }

  .hitech-skeleton {
    position: relative;
    overflow: hidden;
    background-color: var(--skeleton-base);
  }

  .hitech-skeleton::after {
    content: "";
    position: absolute;
    inset: 0;
    transform: translateX(-100%);
    background: linear-gradient(
      90deg,
      transparent 0%,
      var(--skeleton-sheen) 50%,
      transparent 100%
    );
    animation: hitech-skeleton-sweep 1.45s cubic-bezier(0.16, 1, 0.3, 1) infinite;
    will-change: transform;
  }

  @media (prefers-reduced-motion: reduce) {
    .hitech-skeleton::after {
      animation: none;
      display: none;
    }
  }

  html.reduce-motion .hitech-skeleton::after {
    animation: none;
    display: none;
  }

  @keyframes hitech-hero-fade-up {
    0% {
      opacity: 0;
      transform: translate3d(0, 14px, 0);
    }
    100% {
      opacity: 1;
      transform: translate3d(0, 0, 0);
    }
  }

  @keyframes hitech-hero-ken-burns {
    0% {
      transform: scale(1) translate3d(0, 0, 0);
    }
    50% {
      transform: scale(1.07) translate3d(-1.2%, -0.8%, 0);
    }
    100% {
      transform: scale(1) translate3d(0, 0, 0);
    }
  }

  @keyframes hitech-hero-float {
    0%,
    100% {
      transform: translate3d(0, 0, 0);
    }
    50% {
      transform: translate3d(0, -6px, 0);
    }
  }

  @keyframes hitech-hero-slide-progress {
    0% {
      transform: scaleX(0);
    }
    100% {
      transform: scaleX(1);
    }
  }

  .hero-fade-up {
    animation: hitech-hero-fade-up 520ms cubic-bezier(0.16, 1, 0.3, 1) both;
  }

  .hero-delay-1 {
    animation-delay: 80ms;
  }

  .hero-delay-2 {
    animation-delay: 160ms;
  }

  .hero-delay-3 {
    animation-delay: 240ms;
  }

  .hero-ken-burns {
    animation: hitech-hero-ken-burns 20s ease-in-out infinite;
    will-change: transform;
  }

  .hero-float-slow {
    animation: hitech-hero-float 6s ease-in-out infinite;
    will-change: transform;
  }

  .hero-slide-progress {
    transform-origin: left center;
    animation: hitech-hero-slide-progress 5.5s linear forwards;
    will-change: transform;
  }

  @media (prefers-reduced-motion: reduce) {
    .hero-fade-up,
    .hero-ken-burns,
    .hero-float-slow,
    .hero-slide-progress {
      animation: none !important;
      transform: none !important;
    }
  }

  html.reduce-motion .hero-fade-up,
  html.reduce-motion .hero-ken-burns,
  html.reduce-motion .hero-float-slow,
  html.reduce-motion .hero-slide-progress {
    animation: none !important;
    transform: none !important;
  }

  @media print {
    /* Hide non-printable navigation bars and action buttons */
    nav,
    .no-print,
    button:not(.print-include),
    .portal-switcher {
      display: none !important;
    }

    body {
      background-color: #ffffff !important;
      color: #000000 !important;
      font-size: 11pt !important;
      line-height: 1.4 !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }

    .print-container {
      width: 100% !important;
      max-width: 100% !important;
      margin: 0 !important;
      padding: 0 !important;
      background: white !important;
      box-shadow: none !important;
    }

    .page-break-before {
      page-break-before: always !important;
      break-before: page !important;
    }

    .page-break-after {
      page-break-after: always !important;
      break-after: page !important;
    }

    .page-break-inside-avoid {
      page-break-inside: avoid !important;
      break-inside: avoid !important;
    }

    table {
      page-break-inside: auto !important;
    }

    tr {
      page-break-inside: avoid !important;
      page-break-after: auto !important;
    }

    thead {
      display: table-header-group !important;
    }

    tfoot {
      display: table-footer-group !important;
    }
  }
}
```


---

## `src/main.tsx`

```tsx
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(<App />);
```


---

## `src/modules/website/components/DepartmentCard.tsx`

```tsx
import React, { useState } from 'react';
import { ArrowRight, BookOpen, Building2, Users } from 'lucide-react';
import { resolveWebsiteMediaUrl } from '../website-media';
import type { PublicDepartmentSummary } from '../website-types';

interface DepartmentCardProps {
  department: PublicDepartmentSummary;
  onSelectDepartment: (slug: string) => void;
  onSelectStaff?: (slug: string) => void;
}

export function DepartmentCard({
  department,
  onSelectDepartment,
  onSelectStaff,
}: DepartmentCardProps) {
  const [imgError, setImgError] = useState(false);
  const resolvedBanner = resolveWebsiteMediaUrl(department.bannerImageUrl);

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white transition-transform duration-200 hover:-translate-y-0.5 hover:border-[#1769AA]/50">
      <button
        type="button"
        onClick={() => onSelectDepartment(department.slug)}
        className="relative aspect-[16/10] w-full overflow-hidden bg-[#102D50] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA] focus-visible:ring-offset-2"
        aria-label={`Explore ${department.name} department`}
      >
        {resolvedBanner && !imgError ? (
          <img
            src={resolvedBanner}
            alt={`${department.name} laboratory and learning space at HI-TECH College`}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#102D50] to-[#1769AA] p-6 text-white">
            <Building2 className="h-10 w-10 text-[#F5EBDD]" aria-hidden="true" />
            <span className="mt-2 text-sm font-semibold">{department.code}</span>
          </div>
        )}
      </button>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-slate-500">
          <span className="font-mono font-semibold text-[#1769AA]">{department.code}</span>
          <span aria-hidden="true">·</span>
          <span>{department.campusName}</span>
        </div>

        <h3 className="mt-2 text-lg font-bold tracking-tight text-[#102D50]">
          <button
            type="button"
            onClick={() => onSelectDepartment(department.slug)}
            className="text-left hover:text-[#1769AA] focus-visible:outline-none focus-visible:underline"
          >
            {department.name}
          </button>
        </h3>

        <p className="mt-2 line-clamp-3 flex-1 text-sm leading-relaxed text-slate-600">
          {department.shortDescription}
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-3 text-xs text-slate-600 tabular-nums">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <BookOpen className="h-3.5 w-3.5 text-[#1769AA]" aria-hidden="true" />
            {department.programmeCount} Programmes
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Users className="h-3.5 w-3.5 text-[#1769AA]" aria-hidden="true" />
            {department.staffCount} Published Staff
          </span>
        </div>

        {department.hod && (
          <div className="mt-3 rounded-xl bg-[#F4F7FB] px-3.5 py-2.5 text-xs">
            <span className="text-slate-500">Head of Department: </span>
            {onSelectStaff ? (
              <button
                type="button"
                onClick={() => onSelectStaff(department.hod!.slug)}
                className="font-semibold text-[#102D50] hover:text-[#1769AA] hover:underline"
              >
                {department.hod.fullName}
              </button>
            ) : (
              <span className="font-semibold text-[#102D50]">{department.hod.fullName}</span>
            )}
          </div>
        )}

        <div className="mt-4 pt-1">
          <button
            type="button"
            onClick={() => onSelectDepartment(department.slug)}
            className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-semibold text-[#1769AA] hover:text-[#102D50] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA] rounded-lg px-1"
          >
            <span>Explore Department</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </article>
  );
}
```


---

## `src/modules/website/components/StaffCard.tsx`

```tsx
import React, { useState } from 'react';
import { ArrowRight, Mail, MapPin } from 'lucide-react';
import { resolveWebsiteMediaUrl } from '../website-media';
import type { PublicStaffSummary } from '../website-types';

interface StaffCardProps {
  staff: PublicStaffSummary;
  onSelectStaff: (slug: string) => void;
  onSelectDepartment?: (slug: string) => void;
}

function getInitials(name: string): string {
  const parts = name
    .replace(/^(Dr\.|Prof\.|Eng\.|Mrs\.|Ms\.|Mr\.|CPA)\s+/i, '')
    .trim()
    .split(/\s+/);
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');
}

export function StaffCard({ staff, onSelectStaff, onSelectDepartment }: StaffCardProps) {
  const [imgError, setImgError] = useState(false);
  const resolvedPhoto = resolveWebsiteMediaUrl(staff.photoUrl);
  const primaryDept = staff.departments[0];
  const isHodAnywhere = staff.departments.some((d) => d.isHod);

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white transition-transform duration-200 hover:-translate-y-0.5 hover:border-[#1769AA]/50">
      <button
        type="button"
        onClick={() => onSelectStaff(staff.slug)}
        className="relative aspect-[4/3] w-full overflow-hidden bg-[#102D50] text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA] focus-visible:ring-offset-2"
        aria-label={`View profile for ${staff.fullName}, ${staff.officialTitle}`}
      >
        {resolvedPhoto && !imgError ? (
          <img
            src={resolvedPhoto}
            alt={`Portrait of ${staff.fullName}, ${staff.officialTitle} at HI-TECH College`}
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#102D50] to-[#1769AA] text-white">
            <span className="text-3xl font-extrabold tracking-wider">
              {getInitials(staff.fullName)}
            </span>
            <span className="mt-1 text-xs text-slate-200">{staff.category}</span>
          </div>
        )}
      </button>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium text-slate-500">
          <span className="text-[#1769AA] font-semibold">{staff.category}</span>
          {isHodAnywhere && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-[#B83232]">Head of Department</span>
            </>
          )}
        </div>

        <h3 className="mt-2 text-lg font-bold tracking-tight text-[#102D50]">
          <button
            type="button"
            onClick={() => onSelectStaff(staff.slug)}
            className="text-left hover:text-[#1769AA] focus-visible:outline-none focus-visible:underline"
          >
            {staff.fullName}
          </button>
        </h3>

        <p className="mt-1 text-sm font-medium text-slate-700">{staff.officialTitle}</p>

        {staff.designation && (
          <p className="mt-1 text-xs text-slate-500">{staff.designation}</p>
        )}

        <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3 text-xs text-slate-600">
          {primaryDept && (
            <div>
              Department:{' '}
              {onSelectDepartment ? (
                <button
                  type="button"
                  onClick={() => onSelectDepartment(primaryDept.slug)}
                  className="font-semibold text-[#102D50] hover:text-[#1769AA] hover:underline focus-visible:outline-none focus-visible:underline"
                >
                  {primaryDept.name}
                </button>
              ) : (
                <span className="font-semibold text-[#102D50]">{primaryDept.name}</span>
              )}
            </div>
          )}
          {staff.publicEmail && (
            <div className="flex items-center gap-1.5 truncate">
              <Mail className="h-3.5 w-3.5 shrink-0 text-[#1769AA]" aria-hidden="true" />
              <span className="truncate">{staff.publicEmail}</span>
            </div>
          )}
          {staff.officeLocation && (
            <div className="flex items-center gap-1.5 truncate">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
              <span className="truncate">{staff.officeLocation}</span>
            </div>
          )}
        </div>

        <div className="mt-5 pt-2">
          <button
            type="button"
            onClick={() => onSelectStaff(staff.slug)}
            className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-semibold text-[#1769AA] hover:text-[#102D50] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA] rounded-lg px-1"
          >
            <span>View Full Profile</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </article>
  );
}
```


---

## `src/modules/website/components/index.ts`

```typescript
export { DepartmentCard } from './DepartmentCard.tsx';
export { StaffCard } from './StaffCard.tsx';
```


---

## `src/modules/website/departments/DepartmentProfilePage.tsx`

```tsx
import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  BookOpen,
  Briefcase,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Mail,
  MapPin,
  Wrench,
} from 'lucide-react';
import { StaffCard } from '../components/StaffCard';
import { websiteApi } from '../website-api';
import { resolveWebsiteMediaUrl } from '../website-media';
import type { PublicDepartmentDetail } from '../website-types';

interface DepartmentProfilePageProps {
  slug: string;
  onBackToDepartments: () => void;
  onSelectStaff: (staffSlug: string) => void;
  onSelectDepartment: (deptSlug: string) => void;
  onApplyForProgramme: (programmeTitle?: string) => void;
}

export function DepartmentProfilePage({
  slug,
  onBackToDepartments,
  onSelectStaff,
  onSelectDepartment,
  onApplyForProgramme,
}: DepartmentProfilePageProps) {
  const [department, setDepartment] = useState<PublicDepartmentDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [imgError, setImgError] = useState(false);
  const [hodImgError, setHodImgError] = useState(false);
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);

  const loadDepartment = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      setImgError(false);
      setHodImgError(false);
      const data = await websiteApi.getPublicDepartmentBySlug(slug);
      setDepartment(data);
      document.title = data.seoTitle || `${data.name} | HI-TECH College`;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load department details.');
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    loadDepartment();
  }, [loadDepartment]);

  if (loading) {
    return (
      <div className="bg-[#F4F7FB] py-12 px-4 sm:px-6">
        <div className="mx-auto max-w-6xl rounded-2xl border border-slate-200 bg-white p-8 space-y-6">
          <div className="h-5 w-48 rounded bg-slate-200" />
          <div className="h-64 w-full rounded-2xl bg-slate-200" />
          <div className="grid gap-6 md:grid-cols-3">
            <div className="md:col-span-2 h-40 rounded-xl bg-slate-100" />
            <div className="h-40 rounded-xl bg-slate-100" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !department) {
    return (
      <div className="bg-[#F4F7FB] py-16 px-4 sm:px-6">
        <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-4">
          <h1 className="text-xl font-bold text-[#102D50]">Department Unavailable</h1>
          <p className="text-sm text-slate-600">
            {error || 'The requested academic department is either unpublished or could not be found.'}
          </p>
          <button
            type="button"
            onClick={onBackToDepartments}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#102D50] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1769AA]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to All Departments</span>
          </button>
        </div>
      </div>
    );
  }

  const resolvedBanner = resolveWebsiteMediaUrl(department.bannerImageUrl);
  const resolvedHodPhoto = resolveWebsiteMediaUrl(department.hod?.photoUrl);

  return (
    <div className="bg-[#F4F7FB] pb-16">
      {/* Breadcrumb Bar */}
      <div className="border-b border-slate-200 bg-white py-4 px-4 sm:px-6">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 text-sm">
          <button
            type="button"
            onClick={onBackToDepartments}
            className="inline-flex min-h-[40px] items-center gap-2 font-semibold text-[#1769AA] hover:text-[#102D50]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Academic Departments</span>
          </button>
          <div className="text-xs font-medium text-slate-500">
            <span className="font-mono font-semibold text-[#1769AA]">{department.code}</span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span>{department.campusName}</span>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 pt-8 space-y-8">
        {/* Department Hero Banner */}
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="grid grid-cols-1 lg:grid-cols-[1.2fr_1fr]">
            <div className="flex flex-col justify-between p-6 sm:p-8 space-y-6">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-[#1769AA]">
                  {department.code} · {department.campusName}
                </div>
                <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[#102D50] sm:text-3xl">
                  {department.name}
                </h1>
                <p className="mt-3 text-sm leading-relaxed text-slate-700 sm:text-base">
                  {department.overview}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => onApplyForProgramme(department.programmes[0]?.title)}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#B83232] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#9c2727] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B83232] focus-visible:ring-offset-2"
                >
                  <span>Apply Now for 2026 Intake</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
                {department.contactEmail && (
                  <a
                    href={`mailto:${department.contactEmail}`}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-[#102D50] hover:bg-slate-50"
                  >
                    <Mail className="h-4 w-4 text-[#1769AA]" aria-hidden="true" />
                    <span>Email Department</span>
                  </a>
                )}
              </div>
            </div>

            <div className="relative min-h-[260px] bg-[#102D50]">
              {resolvedBanner && !imgError ? (
                <img
                  src={resolvedBanner}
                  alt={`${department.name} facility and students at HI-TECH College`}
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full min-h-[260px] flex-col items-center justify-center bg-gradient-to-br from-[#102D50] to-[#1769AA] text-white">
                  <Building2 className="h-12 w-12 text-[#F5EBDD]" aria-hidden="true" />
                  <span className="mt-2 text-sm font-bold">{department.code}</span>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Main Content + Sidebar */}
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-8">
            {/* Accredited Programmes & Entry Requirements */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-lg font-bold text-[#102D50]">
                  <BookOpen className="h-5 w-5 text-[#1769AA]" aria-hidden="true" />
                  <span>Accredited Programmes &amp; Entry Requirements</span>
                </h2>
                <span className="text-xs font-medium text-slate-500 tabular-nums">
                  {department.programmes.length} Programmes Offered
                </span>
              </div>

              {department.programmes.length === 0 ? (
                <p className="text-sm text-slate-600">
                  Programme schedules are currently being updated by the Academic Registry.
                </p>
              ) : (
                <div className="space-y-4">
                  {department.programmes.map((prog) => (
                    <div
                      key={prog.code}
                      className="rounded-xl border border-slate-200 bg-[#F4F7FB] p-4 space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="text-xs font-semibold text-[#1769AA]">
                            <span className="font-mono">{prog.code}</span> · {prog.level} · {prog.examiningBody}
                          </div>
                          <h3 className="mt-1 text-base font-bold text-[#102D50]">{prog.title}</h3>
                        </div>
                        <button
                          type="button"
                          onClick={() => onApplyForProgramme(prog.title)}
                          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#102D50] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#1769AA]"
                        >
                          <span>Apply</span>
                          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                      <div className="grid gap-2 text-xs text-slate-700 sm:grid-cols-3">
                        <div>
                          <span className="font-semibold text-[#102D50]">Duration:</span>{' '}
                          <span className="tabular-nums">{prog.duration}</span>
                        </div>
                        <div>
                          <span className="font-semibold text-[#102D50]">Study Modes:</span>{' '}
                          {prog.studyModes.join(', ')}
                        </div>
                        <div>
                          <span className="font-semibold text-[#102D50]">Entry Req:</span>{' '}
                          {prog.entryRequirements}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Facilities & Training Laboratories */}
            {department.facilities.length > 0 && (
              <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
                <h2 className="flex items-center gap-2 text-lg font-bold text-[#102D50]">
                  <Wrench className="h-5 w-5 text-[#1769AA]" aria-hidden="true" />
                  <span>Laboratories, Workshops &amp; Facilities</span>
                </h2>
                <ul className="grid gap-3 sm:grid-cols-2 text-sm text-slate-700">
                  {department.facilities.map((facility) => (
                    <li
                      key={facility}
                      className="flex items-start gap-2.5 rounded-xl border border-slate-100 bg-[#F4F7FB] p-3"
                    >
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                      <span>{facility}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {/* Learning Outcomes & Career Opportunities */}
            {(department.learningOutcomes.length > 0 || department.careerOpportunities.length > 0) && (
              <section className="rounded-2xl border border-slate-200 bg-white p-6 grid gap-6 sm:grid-cols-2">
                {department.learningOutcomes.length > 0 && (
                  <div className="space-y-3">
                    <h2 className="text-base font-bold text-[#102D50]">Key Learning Outcomes</h2>
                    <ul className="space-y-2 text-sm text-slate-700 list-disc pl-5">
                      {department.learningOutcomes.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {department.careerOpportunities.length > 0 && (
                  <div className="space-y-3">
                    <h2 className="flex items-center gap-2 text-base font-bold text-[#102D50]">
                      <Briefcase className="h-4 w-4 text-[#1769AA]" aria-hidden="true" />
                      <span>Career Pathways</span>
                    </h2>
                    <ul className="space-y-2 text-sm text-slate-700 list-disc pl-5">
                      {department.careerOpportunities.map((career) => (
                        <li key={career}>{career}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>
            )}
          </div>

          {/* Right Sidebar: HOD Spotlight, Contact, Announcements & FAQs */}
          <aside className="space-y-6">
            {department.hod && (
              <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
                <div className="text-xs font-semibold uppercase tracking-wider text-[#B83232]">
                  Head of Department
                </div>
                <div className="flex items-center gap-4">
                  <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl bg-[#102D50]">
                    {resolvedHodPhoto && !hodImgError ? (
                      <img
                        src={resolvedHodPhoto}
                        alt={`Portrait of ${department.hod.fullName}`}
                        referrerPolicy="no-referrer"
                        onError={() => setHodImgError(true)}
                        className="h-full w-full object-cover object-top"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-sm font-bold text-white">
                        {department.hod.fullName.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-base font-bold text-[#102D50] truncate">
                      {department.hod.fullName}
                    </h2>
                    <p className="text-xs text-slate-600 line-clamp-2">
                      {department.hod.officialTitle}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectStaff(department.hod!.slug)}
                  className="w-full min-h-[40px] rounded-xl border border-slate-300 bg-[#F4F7FB] px-4 text-xs font-semibold text-[#102D50] hover:border-[#1769AA] hover:text-[#1769AA]"
                >
                  View HOD Full Profile
                </button>
              </section>
            )}

            <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3 text-sm text-slate-700">
              <h2 className="text-base font-bold text-[#102D50]">Department Office</h2>
              {department.officeLocation && (
                <div className="flex items-start gap-2.5">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#B83232]" aria-hidden="true" />
                  <span>{department.officeLocation}</span>
                </div>
              )}
              {department.contactEmail && (
                <div className="flex items-center gap-2.5">
                  <Mail className="h-4 w-4 shrink-0 text-[#1769AA]" aria-hidden="true" />
                  <a
                    href={`mailto:${department.contactEmail}`}
                    className="font-medium text-[#1769AA] hover:underline break-all"
                  >
                    {department.contactEmail}
                  </a>
                </div>
              )}
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => onApplyForProgramme(department.programmes[0]?.title)}
                  className="w-full min-h-[44px] rounded-xl bg-[#102D50] px-4 text-xs font-semibold text-white hover:bg-[#1769AA]"
                >
                  Apply to {department.code} Department
                </button>
              </div>
            </section>

            {department.announcements.length > 0 && (
              <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
                <h2 className="flex items-center gap-2 text-base font-bold text-[#102D50]">
                  <Bell className="h-4 w-4 text-[#B83232]" aria-hidden="true" />
                  <span>Department Updates</span>
                </h2>
                <div className="space-y-3">
                  {department.announcements.map((ann) => (
                    <div key={ann.id} className="rounded-xl bg-[#F4F7FB] p-3.5 text-xs space-y-1">
                      <div className="font-semibold text-[#1769AA] tabular-nums">{ann.date}</div>
                      <div className="font-bold text-[#102D50]">{ann.title}</div>
                      <p className="text-slate-600 leading-relaxed">{ann.summary}</p>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {department.faqs.length > 0 && (
              <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
                <h2 className="flex items-center gap-2 text-base font-bold text-[#102D50]">
                  <HelpCircle className="h-4 w-4 text-[#1769AA]" aria-hidden="true" />
                  <span>Frequently Asked Questions</span>
                </h2>
                <div className="space-y-2">
                  {department.faqs.map((faq, idx) => {
                    const isOpen = openFaqIndex === idx;
                    return (
                      <div key={faq.question} className="rounded-xl border border-slate-200">
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                          className="flex w-full items-center justify-between gap-2 p-3 text-left text-xs font-bold text-[#102D50]"
                        >
                          <span>{faq.question}</span>
                          {isOpen ? (
                            <ChevronUp className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                          ) : (
                            <ChevronDown className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
                          )}
                        </button>
                        {isOpen && (
                          <div className="border-t border-slate-100 px-3 py-2.5 text-xs leading-relaxed text-slate-600">
                            {faq.answer}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}
          </aside>
        </div>

        {/* Assigned Department Faculty & Support Staff */}
        <section className="space-y-4 pt-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-extrabold text-[#102D50]">
                Lecturers, Trainers &amp; Department Staff
              </h2>
              <p className="text-sm text-slate-600">
                Published faculty and technical personnel assigned to {department.name}.
              </p>
            </div>
            <span className="text-xs font-semibold text-slate-500 tabular-nums">
              {department.staffMembers.length} Published Members
            </span>
          </div>

          {department.staffMembers.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
              No public staff profiles are currently assigned to this department.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {department.staffMembers.map((member) => (
                <StaffCard
                  key={member.id}
                  staff={member}
                  onSelectStaff={onSelectStaff}
                  onSelectDepartment={onSelectDepartment}
                />
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
```


---

## `src/modules/website/departments/DepartmentsPage.tsx`

```tsx
import React, { useCallback, useEffect, useState } from 'react';
import { Building2, RotateCcw, Search } from 'lucide-react';
import { DepartmentCard } from '../components/DepartmentCard';
import { websiteApi } from '../website-api';
import type { PublicDepartmentSummary } from '../website-types';

interface DepartmentsPageProps {
  onSelectDepartment: (slug: string) => void;
  onSelectStaff: (slug: string) => void;
}

export function DepartmentsPage({
  onSelectDepartment,
  onSelectStaff,
}: DepartmentsPageProps) {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [items, setItems] = useState<PublicDepartmentSummary[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDepartments = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await websiteApi.listPublicDepartments({
        q: search.trim() || undefined,
        page,
        pageSize: 12,
      });
      setItems(data.items);
      setTotal(data.total);
      setTotalPages(data.totalPages);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load academic departments.');
    } finally {
      setLoading(false);
    }
  }, [search, page]);

  useEffect(() => {
    loadDepartments();
  }, [loadDepartments]);

  useEffect(() => {
    document.title = 'Academic Departments | HI-TECH College of Technology & Applied Sciences';
  }, []);

  return (
    <div className="bg-[#F4F7FB] pb-16">
      <section className="border-b border-slate-200 bg-[#102D50] py-12 px-4 sm:px-6 text-white">
        <div className="mx-auto max-w-7xl space-y-3">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#F5EBDD]">
            Schools, Faculties &amp; Centres of Excellence
          </div>
          <h1 className="max-w-3xl text-3xl font-extrabold tracking-tight sm:text-4xl text-balance">
            Academic Departments
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-slate-200 sm:text-base">
            Explore HI-TECH College’s accredited academic departments, training laboratories, programme entry requirements, Heads of Departments, and teaching faculty.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 pt-8 space-y-6">
        <section
          aria-label="Search academic departments"
          className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1 max-w-xl">
              <label htmlFor="departments-search-input" className="sr-only">
                Search departments by name, code, or programme
              </label>
              <Search
                className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="departments-search-input"
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search departments, codes, programmes, or labs..."
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 text-sm text-[#102D50] focus-visible:border-[#1769AA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA]"
              />
            </div>

            <div className="flex items-center gap-3 text-xs text-slate-600">
              <span className="tabular-nums">
                Showing <strong className="text-[#102D50]">{items.length}</strong> of{' '}
                <strong className="text-[#102D50]">{total}</strong> published departments
              </span>
              {search && (
                <button
                  type="button"
                  onClick={() => {
                    setSearch('');
                    setPage(1);
                  }}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-[#B83232] hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B83232]"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Clear Search</span>
                </button>
              )}
            </div>
          </div>
        </section>

        {loading ? (
          <div
            aria-busy="true"
            aria-label="Loading published academic departments"
            className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3"
          >
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 space-y-4"
              >
                <div className="aspect-[16/10] w-full rounded-xl bg-slate-200" />
                <div className="h-3.5 w-1/3 rounded bg-slate-200" />
                <div className="h-5 w-3/4 rounded bg-slate-200" />
                <div className="h-4 w-5/6 rounded bg-slate-100" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div
            role="alert"
            className="rounded-2xl border border-red-200 bg-white p-8 text-center space-y-3"
          >
            <p className="text-sm font-semibold text-[#B83232]">{error}</p>
            <button
              type="button"
              onClick={loadDepartments}
              className="min-h-[44px] rounded-xl bg-[#102D50] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1769AA]"
            >
              Retry Loading Departments
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center space-y-3">
            <Building2 className="mx-auto h-10 w-10 text-slate-400" aria-hidden="true" />
            <h2 className="text-lg font-bold text-[#102D50]">No academic departments matched</h2>
            <p className="mx-auto max-w-md text-sm text-slate-600">
              Try clearing your search query to view all accredited HI-TECH College departments.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((dept) => (
              <DepartmentCard
                key={dept.id}
                department={dept}
                onSelectDepartment={onSelectDepartment}
                onSelectStaff={onSelectStaff}
              />
            ))}
          </div>
        )}

        {!loading && totalPages > 1 && (
          <nav
            aria-label="Departments directory pagination"
            className="flex items-center justify-center gap-3 pt-4"
          >
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-[#102D50] disabled:opacity-40"
            >
              Previous
            </button>
            <span className="text-sm font-medium text-slate-600 tabular-nums">
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-[#102D50] disabled:opacity-40"
            >
              Next
            </button>
          </nav>
        )}
      </div>
    </div>
  );
}
```


---

## `src/modules/website/staff/StaffDirectoryPage.tsx`

```tsx
import React, { useCallback, useEffect, useState } from 'react';
import { RotateCcw, Search, Users } from 'lucide-react';
import { StaffCard } from '../components/StaffCard';
import { websiteApi } from '../website-api';
import {
  WEBSITE_STAFF_CATEGORIES,
  type PublicStaffSummary,
} from '../website-types';

interface StaffDirectoryPageProps {
  initialCategory?: string;
  onSelectStaff: (slug: string) => void;
  onSelectDepartment: (slug: string) => void;
}

export function StaffDirectoryPage({
  initialCategory,
  onSelectStaff,
  onSelectDepartment,
}: StaffDirectoryPageProps) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<string>(initialCategory ?? 'ALL');
  const [departmentId, setDepartmentId] = useState<string>('ALL');
  const [page, setPage] = useState(1);

  useEffect(() => {
    setCategory(initialCategory ?? 'ALL');
    setPage(1);
  }, [initialCategory]);

  const [items, setItems] = useState<PublicStaffSummary[]>([]);
  const [departments, setDepartments] = useState<{ id: string; slug: string; name: string }[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadStaff = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await websiteApi.listPublicStaff({
        q: search.trim() || undefined,
        category: category === 'ALL' ? undefined : category,
        departmentId: departmentId === 'ALL' ? undefined : departmentId,
        page,
        pageSize: 12,
      });
      setItems(data.items);
      setDepartments(data.departments);
      setTotal(data.total);
      setTotalPages(data.totalPages);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load the staff directory.');
    } finally {
      setLoading(false);
    }
  }, [search, category, departmentId, page]);

  useEffect(() => {
    loadStaff();
  }, [loadStaff]);

  useEffect(() => {
    document.title = 'Our Staff | HI-TECH College of Technology & Applied Sciences';
  }, []);

  return (
    <div className="bg-[#F4F7FB] pb-16">
      {/* Institutional Hero Header */}
      <section className="border-b border-slate-200 bg-[#102D50] py-12 px-4 sm:px-6 text-white">
        <div className="mx-auto max-w-7xl space-y-3">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#F5EBDD]">
            Academic &amp; Administrative Directory
          </div>
          <h1 className="max-w-3xl text-3xl font-extrabold tracking-tight sm:text-4xl text-balance">
            Our Staff &amp; Academic Leadership
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-slate-200 sm:text-base">
            Meet HI-TECH College’s Principal’s Office, Registrar, Heads of Departments, TVET-accredited lecturers, ICT engineers, and student support specialists.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 pt-8 space-y-6">
        {/* Search & Filter Controls */}
        <section
          aria-label="Filter college staff directory"
          className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4"
        >
          <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
            <div className="relative md:col-span-5">
              <label htmlFor="staff-directory-search" className="sr-only">
                Search staff by name, title, or specialization
              </label>
              <Search
                className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-slate-400"
                aria-hidden="true"
              />
              <input
                id="staff-directory-search"
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search by name, title, or subject..."
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 text-sm text-[#102D50] focus-visible:border-[#1769AA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA]"
              />
            </div>

            <div className="md:col-span-4">
              <label htmlFor="staff-category-filter" className="sr-only">
                Filter by staff category
              </label>
              <select
                id="staff-category-filter"
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value);
                  setPage(1);
                }}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium text-[#102D50] focus-visible:border-[#1769AA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA]"
              >
                <option value="ALL">All Staff Categories ({WEBSITE_STAFF_CATEGORIES.length})</option>
                {WEBSITE_STAFF_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <label htmlFor="staff-department-filter" className="sr-only">
                Filter by academic department
              </label>
              <select
                id="staff-department-filter"
                value={departmentId}
                onChange={(e) => {
                  setDepartmentId(e.target.value);
                  setPage(1);
                }}
                className="min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm font-medium text-[#102D50] focus-visible:border-[#1769AA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA]"
              >
                <option value="ALL">All Academic Departments</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3 text-xs text-slate-600">
            <div className="tabular-nums">
              Showing <strong className="text-[#102D50]">{items.length}</strong> of{' '}
              <strong className="text-[#102D50]">{total}</strong> published staff members
            </div>
            {(search || category !== 'ALL' || departmentId !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setCategory('ALL');
                  setDepartmentId('ALL');
                  setPage(1);
                }}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-semibold text-[#B83232] hover:bg-red-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B83232]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear Filters</span>
              </button>
            )}
          </div>
        </section>

        {/* States & Directory Grid */}
        {loading ? (
          <div
            aria-busy="true"
            aria-label="Loading published staff directory"
            className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3"
          >
            {Array.from({ length: 6 }).map((_, idx) => (
              <div
                key={idx}
                className="overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 space-y-4"
              >
                <div className="aspect-[4/3] w-full rounded-xl bg-slate-200" />
                <div className="h-3.5 w-1/3 rounded bg-slate-200" />
                <div className="h-5 w-2/3 rounded bg-slate-200" />
                <div className="h-4 w-4/5 rounded bg-slate-100" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div
            role="alert"
            className="rounded-2xl border border-red-200 bg-white p-8 text-center space-y-3"
          >
            <p className="text-sm font-semibold text-[#B83232]">{error}</p>
            <button
              type="button"
              onClick={loadStaff}
              className="min-h-[44px] rounded-xl bg-[#102D50] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1769AA]"
            >
              Retry Loading Staff Directory
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center space-y-3">
            <Users className="mx-auto h-10 w-10 text-slate-400" aria-hidden="true" />
            <h2 className="text-lg font-bold text-[#102D50]">No staff profiles matched</h2>
            <p className="mx-auto max-w-md text-sm text-slate-600">
              Try clearing your search or selecting another category or department filter.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((member) => (
              <StaffCard
                key={member.id}
                staff={member}
                onSelectStaff={onSelectStaff}
                onSelectDepartment={onSelectDepartment}
              />
            ))}
          </div>
        )}

        {/* Pagination */}
        {!loading && totalPages > 1 && (
          <nav
            aria-label="Staff directory pagination"
            className="flex items-center justify-center gap-3 pt-4"
          >
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-[#102D50] disabled:opacity-40"
            >
              Previous
            </button>
            <span className="text-sm font-medium text-slate-600 tabular-nums">
              Page {page} of {totalPages}
            </span>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-[#102D50] disabled:opacity-40"
            >
              Next
            </button>
          </nav>
        )}
      </div>
    </div>
  );
}
```


---

## `src/modules/website/staff/StaffProfilePage.tsx`

```tsx
import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Award,
  BookOpen,
  Building2,
  Clock,
  ExternalLink,
  GraduationCap,
  Mail,
  MapPin,
} from 'lucide-react';
import { websiteApi } from '../website-api';
import { resolveWebsiteMediaUrl } from '../website-media';
import type { PublicStaffProfileDetail } from '../website-types';

interface StaffProfilePageProps {
  slug: string;
  onBackToDirectory: () => void;
  onSelectDepartment: (deptSlug: string) => void;
  onEnquireAboutProgramme: () => void;
}

export function StaffProfilePage({
  slug,
  onBackToDirectory,
  onSelectDepartment,
  onEnquireAboutProgramme,
}: StaffProfilePageProps) {
  const [profile, setProfile] = useState<PublicStaffProfileDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [imgError, setImgError] = useState(false);

  const loadProfile = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      setImgError(false);
      const data = await websiteApi.getPublicStaffBySlug(slug);
      setProfile(data);
      document.title = data.seoTitle || `${data.fullName} | HI-TECH College`;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load staff profile.');
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  if (loading) {
    return (
      <div className="bg-[#F4F7FB] py-12 px-4 sm:px-6">
        <div className="mx-auto max-w-5xl rounded-2xl border border-slate-200 bg-white p-8 space-y-6">
          <div className="h-5 w-40 rounded bg-slate-200" />
          <div className="grid gap-8 md:grid-cols-[300px_1fr]">
            <div className="aspect-[3/4] rounded-2xl bg-slate-200" />
            <div className="space-y-4">
              <div className="h-8 w-2/3 rounded bg-slate-200" />
              <div className="h-5 w-1/2 rounded bg-slate-100" />
              <div className="h-28 w-full rounded bg-slate-100" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="bg-[#F4F7FB] py-16 px-4 sm:px-6">
        <div className="mx-auto max-w-2xl rounded-2xl border border-slate-200 bg-white p-8 text-center space-y-4">
          <h1 className="text-xl font-bold text-[#102D50]">Staff Profile Unavailable</h1>
          <p className="text-sm text-slate-600">
            {error || 'The requested staff profile is either unpublished or could not be found.'}
          </p>
          <button
            type="button"
            onClick={onBackToDirectory}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#102D50] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1769AA]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Our Staff Directory</span>
          </button>
        </div>
      </div>
    );
  }

  const resolvedPhoto = resolveWebsiteMediaUrl(profile.photoUrl);

  return (
    <div className="bg-[#F4F7FB] pb-16">
      <div className="border-b border-slate-200 bg-white py-4 px-4 sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 text-sm">
          <button
            type="button"
            onClick={onBackToDirectory}
            className="inline-flex min-h-[40px] items-center gap-2 font-semibold text-[#1769AA] hover:text-[#102D50]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Our Staff Directory</span>
          </button>
          <span className="text-xs font-medium text-slate-500">
            {profile.category} · HI-TECH College Faculty &amp; Staff
          </span>
        </div>
      </div>

      <div className="mx-auto max-w-6xl px-4 sm:px-6 pt-8 space-y-8">
        {/* Top Hero Split */}
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="grid grid-cols-1 items-stretch md:grid-cols-[320px_1fr]">
            <div className="relative min-h-[320px] bg-[#102D50]">
              {resolvedPhoto && !imgError ? (
                <img
                  src={resolvedPhoto}
                  alt={`Portrait of ${profile.fullName}`}
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="h-full w-full object-cover object-top"
                />
              ) : (
                <div className="flex h-full min-h-[320px] items-center justify-center bg-gradient-to-br from-[#102D50] to-[#1769AA] text-4xl font-extrabold text-white">
                  {profile.fullName.slice(0, 2).toUpperCase()}
                </div>
              )}
            </div>

            <div className="flex flex-col justify-between p-6 sm:p-8 space-y-6">
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-[#1769AA]">
                  {profile.category}
                </div>
                <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[#102D50] sm:text-3xl">
                  {profile.fullName}
                </h1>
                <p className="mt-1 text-base font-semibold text-slate-700">
                  {profile.officialTitle}
                </p>
                {profile.designation && (
                  <p className="mt-1 text-sm text-slate-500">{profile.designation}</p>
                )}

                <p className="mt-5 text-sm leading-relaxed text-slate-700 max-w-3xl">
                  {profile.biography}
                </p>
              </div>

              <div className="grid gap-3 border-t border-slate-100 pt-5 sm:grid-cols-2 text-sm text-slate-700">
                {profile.publicEmail && (
                  <div className="flex items-center gap-2.5">
                    <Mail className="h-4 w-4 shrink-0 text-[#1769AA]" aria-hidden="true" />
                    <a
                      href={`mailto:${profile.publicEmail}`}
                      className="font-medium text-[#102D50] hover:text-[#1769AA] hover:underline"
                    >
                      {profile.publicEmail}
                    </a>
                  </div>
                )}
                {profile.officeLocation && (
                  <div className="flex items-start gap-2.5">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#B83232]" aria-hidden="true" />
                    <span>{profile.officeLocation}</span>
                  </div>
                )}
                {profile.officeHours && (
                  <div className="flex items-start gap-2.5">
                    <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[#1769AA]" aria-hidden="true" />
                    <span>Consultation: {profile.officeHours}</span>
                  </div>
                )}
                {profile.linkedinUrl && (
                  <div className="flex items-center gap-2.5">
                    <ExternalLink className="h-4 w-4 shrink-0 text-[#1769AA]" aria-hidden="true" />
                    <a
                      href={profile.linkedinUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="font-medium text-[#1769AA] hover:underline"
                    >
                      Professional Profile Link
                    </a>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                {profile.publicEmail && (
                  <a
                    href={`mailto:${profile.publicEmail}`}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#102D50] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1769AA]"
                  >
                    <Mail className="h-4 w-4" aria-hidden="true" />
                    <span>Email Office</span>
                  </a>
                )}
                <button
                  type="button"
                  onClick={onEnquireAboutProgramme}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-[#102D50] hover:bg-slate-50"
                >
                  <span>Admissions &amp; Academic Enquiry</span>
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Academic Credentials & Department Assignments */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2 space-y-6">
            {profile.academicQualifications.length > 0 && (
              <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
                <h2 className="flex items-center gap-2 text-lg font-bold text-[#102D50]">
                  <GraduationCap className="h-5 w-5 text-[#1769AA]" aria-hidden="true" />
                  <span>Academic Qualifications</span>
                </h2>
                <ul className="space-y-2 text-sm text-slate-700 list-disc pl-5">
                  {profile.academicQualifications.map((q) => (
                    <li key={q}>{q}</li>
                  ))}
                </ul>
              </section>
            )}

            {profile.subjectsTaught.length > 0 && (
              <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-3">
                <h2 className="flex items-center gap-2 text-lg font-bold text-[#102D50]">
                  <BookOpen className="h-5 w-5 text-[#1769AA]" aria-hidden="true" />
                  <span>Programmes &amp; Subjects Taught</span>
                </h2>
                <ul className="space-y-2 text-sm text-slate-700 list-disc pl-5">
                  {profile.subjectsTaught.map((sub) => (
                    <li key={sub}>{sub}</li>
                  ))}
                </ul>
              </section>
            )}

            {(profile.specializations.length > 0 || profile.professionalCertifications.length > 0) && (
              <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
                {profile.specializations.length > 0 && (
                  <div>
                    <h2 className="text-base font-bold text-[#102D50]">Areas of Specialisation</h2>
                    <p className="mt-1.5 text-sm text-slate-700">
                      {profile.specializations.join(' · ')}
                    </p>
                  </div>
                )}
                {profile.professionalCertifications.length > 0 && (
                  <div className="border-t border-slate-100 pt-4">
                    <h2 className="flex items-center gap-2 text-base font-bold text-[#102D50]">
                      <Award className="h-4 w-4 text-[#B83232]" aria-hidden="true" />
                      <span>Professional Memberships &amp; Certifications</span>
                    </h2>
                    <ul className="mt-2 space-y-1.5 text-sm text-slate-700 list-disc pl-5">
                      {profile.professionalCertifications.map((cert) => (
                        <li key={cert}>{cert}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>
            )}
          </div>

          <aside className="space-y-6">
            <section className="rounded-2xl border border-slate-200 bg-white p-6 space-y-4">
              <h2 className="flex items-center gap-2 text-base font-bold text-[#102D50]">
                <Building2 className="h-4 w-4 text-[#1769AA]" aria-hidden="true" />
                <span>Department Affiliations</span>
              </h2>
              {profile.departments.length === 0 ? (
                <p className="text-sm text-slate-600">
                  Institutional governance &amp; central college administration.
                </p>
              ) : (
                <div className="space-y-3">
                  {profile.departments.map((dept) => (
                    <button
                      key={dept.id}
                      type="button"
                      onClick={() => onSelectDepartment(dept.slug)}
                      className="w-full rounded-xl border border-slate-200 bg-[#F4F7FB] p-3.5 text-left transition-colors hover:border-[#1769AA]"
                    >
                      <div className="text-sm font-bold text-[#102D50]">{dept.name}</div>
                      <div className="mt-1 text-xs text-slate-600">
                        {dept.isHod ? 'Head of Department' : dept.roleInDepartment}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}
```


---

## `src/modules/website/website-api.ts`

```typescript
import type {
  CmsDepartmentItem,
  CmsStaffProfileItem,
  CmsSummaryResponse,
  PublicDepartmentDetail,
  PublicDepartmentSummary,
  PublicStaffProfileDetail,
  PublicStaffSummary,
  WebsiteStaffCategory,
} from './website-types';

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    credentials: 'include',
    headers: {
      Accept: 'application/json',
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init?.headers ?? {}),
    },
  });

  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success) {
    throw new Error(json?.error || `Request failed (${res.status})`);
  }
  return json.data as T;
}

export const websiteApi = {
  // Public directory endpoints
  listPublicStaff(params: {
    q?: string;
    category?: string;
    departmentId?: string;
    page?: number;
    pageSize?: number;
  }) {
    const qs = new URLSearchParams();
    if (params.q) qs.set('q', params.q);
    if (params.category && params.category !== 'ALL') qs.set('category', params.category);
    if (params.departmentId && params.departmentId !== 'ALL') qs.set('departmentId', params.departmentId);
    if (params.page) qs.set('page', String(params.page));
    if (params.pageSize) qs.set('pageSize', String(params.pageSize));
    return requestJson<{
      items: PublicStaffSummary[];
      total: number;
      page: number;
      pageSize: number;
      totalPages: number;
      categories: WebsiteStaffCategory[];
      departments: { id: string; slug: string; name: string }[];
    }>(`/api/public/staff?${qs.toString()}`);
  },

  getPublicStaffBySlug(slug: string) {
    return requestJson<PublicStaffProfileDetail>(`/api/public/staff/${encodeURIComponent(slug)}`);
  },

  listPublicDepartments(params: { q?: string; page?: number; pageSize?: number }) {
    const qs = new URLSearchParams();
    if (params.q) qs.set('q', params.q);
    if (params.page) qs.set('page', String(params.page));
    if (params.pageSize) qs.set('pageSize', String(params.pageSize));
    return requestJson<{
      items: PublicDepartmentSummary[];
      total: number;
      page: number;
      pageSize: number;
      totalPages: number;
    }>(`/api/public/departments?${qs.toString()}`);
  },

  getPublicDepartmentBySlug(slug: string) {
    return requestJson<PublicDepartmentDetail>(`/api/public/departments/${encodeURIComponent(slug)}`);
  },

  subscribeNewsletter(email: string, source = 'website-footer') {
    return requestJson<{
      alreadySubscribed: boolean;
      email: string;
      message: string;
    }>('/api/public/newsletter/subscribe', {
      method: 'POST',
      body: JSON.stringify({ email, source }),
    });
  },

  // Staff Website CMS endpoints
  getCmsSummary() {
    return requestJson<CmsSummaryResponse>('/api/website/summary');
  },

  listCmsStaff(params: { q?: string; status?: string; category?: string; departmentId?: string }) {
    const qs = new URLSearchParams();
    if (params.q) qs.set('q', params.q);
    if (params.status) qs.set('status', params.status);
    if (params.category) qs.set('category', params.category);
    if (params.departmentId) qs.set('departmentId', params.departmentId);
    return requestJson<{
      items: CmsStaffProfileItem[];
      categories: WebsiteStaffCategory[];
      departments: { id: string; name: string; slug: string; status: string }[];
    }>(`/api/website/staff?${qs.toString()}`);
  },

  createStaff(payload: Partial<CmsStaffProfileItem>) {
    return requestJson<CmsStaffProfileItem>('/api/website/staff', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateStaff(id: string, payload: Partial<CmsStaffProfileItem>) {
    return requestJson<CmsStaffProfileItem>(`/api/website/staff/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  transitionStaffStatus(id: string, action: 'submit' | 'approve' | 'publish' | 'archive') {
    return requestJson<CmsStaffProfileItem>(
      `/api/website/staff/${encodeURIComponent(id)}/${action}`,
      { method: 'POST' }
    );
  },

  listCmsDepartments(params: { q?: string; status?: string }) {
    const qs = new URLSearchParams();
    if (params.q) qs.set('q', params.q);
    if (params.status) qs.set('status', params.status);
    return requestJson<{
      items: CmsDepartmentItem[];
      staffOptions: {
        id: string;
        fullName: string;
        officialTitle: string;
        category: string;
        status: string;
      }[];
    }>(`/api/website/departments?${qs.toString()}`);
  },

  createDepartment(payload: Partial<CmsDepartmentItem>) {
    return requestJson<CmsDepartmentItem>('/api/website/departments', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateDepartment(id: string, payload: Partial<CmsDepartmentItem>) {
    return requestJson<CmsDepartmentItem>(`/api/website/departments/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  transitionDepartmentStatus(id: string, action: 'submit' | 'approve' | 'publish' | 'archive') {
    return requestJson<CmsDepartmentItem>(
      `/api/website/departments/${encodeURIComponent(id)}/${action}`,
      { method: 'POST' }
    );
  },

  assignDepartmentStaff(
    departmentId: string,
    assignments: {
      staffProfileId: string;
      isHod: boolean;
      roleInDepartment?: string;
      isPrimaryDepartment?: boolean;
      displayOrder?: number;
    }[]
  ) {
    return requestJson<{ department: CmsDepartmentItem }>(
      `/api/website/departments/${encodeURIComponent(departmentId)}/assign-staff`,
      {
        method: 'POST',
        body: JSON.stringify({ assignments }),
      }
    );
  },

  async exportDirectoryCsv(): Promise<void> {
    const res = await fetch('/api/website/staff/export/csv', { credentials: 'include' });
    if (!res.ok) throw new Error('Unable to export CSV directory.');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'hitech-public-staff-directory.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
};
```


---

## `src/modules/website/website-media.ts`

```typescript
import campusHeroBanner from '../../assets/images/campus_hero_banner_1794587290452.jpg';
import hitechComputingLab from '../../assets/images/hitech_computing_lab_1794981896260.jpg';
import hitechInnovationCampus from '../../assets/images/hitech_innovation_campus_1794981896251.jpg';
import studentLibraryPromo from '../../assets/images/student_library_promo_1794587291004.jpg';
import studentProfilePortrait from '../../assets/images/student_profile_portrait_1794587291385.jpg';
import staffPrincipalPortrait from '../../assets/images/staff_principal_portrait_1795068915341.jpg';
import staffHodComputing from '../../assets/images/staff_hod_computing_1795068915093.jpg';
import staffLecturerEngineering from '../../assets/images/staff_lecturer_engineering_1795068915515.jpg';
import staffRegistrarDirector from '../../assets/images/staff_registrar_director_1795068915251.jpg';
import deptBusinessFinance from '../../assets/images/dept_business_finance_1795068915149.jpg';
import deptEngineeringLab from '../../assets/images/dept_engineering_lab_1795068915130.jpg';

const MEDIA_MAP: Record<string, string> = {
  '/src/assets/images/campus_hero_banner_1794587290452.jpg': campusHeroBanner,
  '/src/assets/images/hitech_computing_lab_1794981896260.jpg': hitechComputingLab,
  '/src/assets/images/hitech_innovation_campus_1794981896251.jpg': hitechInnovationCampus,
  '/src/assets/images/student_library_promo_1794587291004.jpg': studentLibraryPromo,
  '/src/assets/images/student_profile_portrait_1794587291385.jpg': studentProfilePortrait,
  '/src/assets/images/staff_principal_portrait_1795068915341.jpg': staffPrincipalPortrait,
  '/src/assets/images/staff_hod_computing_1795068915093.jpg': staffHodComputing,
  '/src/assets/images/staff_lecturer_engineering_1795068915515.jpg': staffLecturerEngineering,
  '/src/assets/images/staff_registrar_director_1795068915251.jpg': staffRegistrarDirector,
  '/src/assets/images/dept_business_finance_1795068915149.jpg': deptBusinessFinance,
  '/src/assets/images/dept_engineering_lab_1795068915130.jpg': deptEngineeringLab,
};

export const STAFF_PHOTO_PRESETS = [
  {
    label: 'Principal / Senior Executive Portrait',
    value: '/src/assets/images/staff_principal_portrait_1795068915341.jpg',
  },
  {
    label: 'HOD Computing / Academic Professor Portrait',
    value: '/src/assets/images/staff_hod_computing_1795068915093.jpg',
  },
  {
    label: 'Senior Technical Lecturer Portrait',
    value: '/src/assets/images/staff_lecturer_engineering_1795068915515.jpg',
  },
  {
    label: 'Registrar / Academic Administrator Portrait',
    value: '/src/assets/images/staff_registrar_director_1795068915251.jpg',
  },
  {
    label: 'Campus Faculty / Staff Portrait',
    value: '/src/assets/images/student_profile_portrait_1794587291385.jpg',
  },
];

export const DEPARTMENT_BANNER_PRESETS = [
  {
    label: 'Computing & Innovation Lab',
    value: '/src/assets/images/hitech_computing_lab_1794981896260.jpg',
  },
  {
    label: 'Business & Finance Seminar Hall',
    value: '/src/assets/images/dept_business_finance_1795068915149.jpg',
  },
  {
    label: 'Engineering & Robotics Workshop',
    value: '/src/assets/images/dept_engineering_lab_1795068915130.jpg',
  },
  {
    label: 'HI-TECH Innovation Campus Exterior',
    value: '/src/assets/images/hitech_innovation_campus_1794981896251.jpg',
  },
  {
    label: 'Learning Resource Centre & Library',
    value: '/src/assets/images/student_library_promo_1794587291004.jpg',
  },
  {
    label: 'Main Campus Panoramic View',
    value: '/src/assets/images/campus_hero_banner_1794587290452.jpg',
  },
];

export function resolveWebsiteMediaUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (MEDIA_MAP[url]) return MEDIA_MAP[url];
  return url;
}
```


---

## `src/modules/website/website-types.ts`

```typescript
export type WebsiteContentStatus =
  | 'DRAFT'
  | 'PENDING_APPROVAL'
  | 'PUBLISHED'
  | 'ARCHIVED';

export const WEBSITE_STAFF_CATEGORIES = [
  'College leadership',
  "Principal's office",
  'Deputy Principal',
  'Registrar',
  'Heads of Departments',
  'Lecturers and trainers',
  'ICT and technical support',
  'Finance and administration',
  'Human Resource',
  'Library staff',
  'Student affairs and welfare',
  'Admissions and marketing',
  'Quality assurance',
  'Examination and certification office',
  'Support and maintenance staff',
] as const;

export type WebsiteStaffCategory = (typeof WEBSITE_STAFF_CATEGORIES)[number];

export interface PublicDepartmentRef {
  id: string;
  slug: string;
  name: string;
  isHod: boolean;
  roleInDepartment: string;
}

export interface PublicStaffSummary {
  id: string;
  slug: string;
  fullName: string;
  titlePrefix: string | null;
  officialTitle: string;
  positionTitle: string;
  designation: string;
  category: WebsiteStaffCategory;
  photoUrl: string | null;
  publicEmail: string | null;
  officeLocation: string | null;
  featured: boolean;
  displayOrder: number;
  departments: PublicDepartmentRef[];
}

export interface PublicStaffProfileDetail extends PublicStaffSummary {
  biography: string;
  academicQualifications: string[];
  professionalCertifications: string[];
  specializations: string[];
  subjectsTaught: string[];
  officeHours: string | null;
  linkedinUrl: string | null;
  seoTitle?: string;
  seoDescription?: string;
}

export interface DepartmentProgrammeItem {
  code: string;
  title: string;
  level: 'Diploma' | 'Certificate' | 'Professional' | 'Short Course';
  duration: string;
  entryRequirements: string;
  studyModes: string[];
  examiningBody: string;
}

export interface DepartmentAnnouncementItem {
  id: string;
  title: string;
  date: string;
  summary: string;
}

export interface DepartmentFaqItem {
  question: string;
  answer: string;
}

export interface PublicDepartmentSummary {
  id: string;
  slug: string;
  code: string;
  name: string;
  shortDescription: string;
  bannerImageUrl: string | null;
  contactEmail: string | null;
  officeLocation: string | null;
  campusName: string;
  featured: boolean;
  displayOrder: number;
  programmeCount: number;
  staffCount: number;
  hod: {
    id: string;
    slug: string;
    fullName: string;
    officialTitle: string;
    photoUrl: string | null;
  } | null;
}

export interface PublicDepartmentDetail extends PublicDepartmentSummary {
  overview: string;
  programmes: DepartmentProgrammeItem[];
  facilities: string[];
  learningOutcomes: string[];
  careerOpportunities: string[];
  announcements: DepartmentAnnouncementItem[];
  faqs: DepartmentFaqItem[];
  staffMembers: PublicStaffSummary[];
  seoTitle?: string;
  seoDescription?: string;
}

export interface CmsStaffProfileItem {
  id: string;
  slug: string;
  fullName: string;
  titlePrefix: string | null;
  officialTitle: string;
  positionTitle: string;
  designation: string;
  category: WebsiteStaffCategory;
  primaryDepartmentId: string | null;
  secondaryDepartmentIds: string[];
  photoUrl: string | null;
  biography: string;
  academicQualifications: string[];
  professionalCertifications: string[];
  specializations: string[];
  subjectsTaught: string[];
  publicEmail: string | null;
  officeLocation: string | null;
  officeHours: string | null;
  linkedinUrl: string | null;
  featured: boolean;
  displayOrder: number;
  showOnPublicWebsite: boolean;
  status: WebsiteContentStatus;
  updatedByName: string;
  updatedAt: string;
  seoTitle?: string;
  seoDescription?: string;
}

export interface DepartmentStaffAssignmentItem {
  id: string;
  departmentId: string;
  staffProfileId: string;
  isHod: boolean;
  roleInDepartment: string;
  isPrimaryDepartment: boolean;
  displayOrder: number;
}

export interface CmsDepartmentItem {
  id: string;
  slug: string;
  code: string;
  name: string;
  shortDescription: string;
  overview: string;
  bannerImageUrl: string | null;
  hodStaffProfileId: string | null;
  contactEmail: string | null;
  officeLocation: string | null;
  campusName: string;
  programmes: DepartmentProgrammeItem[];
  facilities: string[];
  learningOutcomes: string[];
  careerOpportunities: string[];
  announcements: DepartmentAnnouncementItem[];
  faqs: DepartmentFaqItem[];
  featured: boolean;
  displayOrder: number;
  showOnPublicWebsite: boolean;
  status: WebsiteContentStatus;
  updatedByName: string;
  updatedAt: string;
  seoTitle?: string;
  seoDescription?: string;
  assignments: DepartmentStaffAssignmentItem[];
}

export interface CmsSummaryResponse {
  staff: {
    total: number;
    published: number;
    draft: number;
    pendingApproval: number;
    archived: number;
    withoutDepartment: number;
  };
  departments: {
    total: number;
    published: number;
    draft: number;
    pendingApproval: number;
    archived: number;
  };
  staffByDepartment: {
    departmentId: string;
    departmentName: string;
    status: WebsiteContentStatus;
    staffCount: number;
    hasHod: boolean;
  }[];
  pendingApprovals: {
    entityType: 'STAFF_PROFILE' | 'DEPARTMENT';
    id: string;
    title: string;
    subtitle: string;
    submittedAt: string;
    updatedByName: string;
  }[];
  recentAuditLogs: {
    id: string;
    entityType: string;
    entityLabel: string;
    action: string;
    actorName: string;
    actorRole: string;
    detail: string;
    createdAt: string;
  }[];
}
```


---

## `src/website/PublicWebsite.tsx`

```tsx
import React, { useState } from "react";
import WebsiteHeader from "./components/WebsiteHeader";
import WebsiteFooter from "./components/WebsiteFooter";
import PortalAccessModal from "./components/PortalAccessModal";
import Home from "./pages/Home";
import About from "./pages/About";
import Academics from "./pages/Academics";
import CourseDetails from "./pages/CourseDetails";
import Admissions from "./pages/Admissions";
import Apply from "./pages/Apply";
import CampusLife from "./pages/CampusLife";
import News from "./pages/News";
import Resources from "./pages/Resources";
import Contact from "./pages/Contact";
import StudentPortalGuide from "./pages/StudentPortalGuide";
import PublicGovernancePages from "./pages/PublicGovernancePages";
import CollegeChatbot from "./components/CollegeChatbot";
import CookieConsentBanner from "./components/CookieConsentBanner";
import PublicVerifyEnquireModals from "./components/PublicVerifyEnquireModals";
import { StaffDirectoryPage } from "../modules/website/staff/StaffDirectoryPage";
import { StaffProfilePage } from "../modules/website/staff/StaffProfilePage";
import { DepartmentsPage } from "../modules/website/departments/DepartmentsPage";
import { DepartmentProfilePage } from "../modules/website/departments/DepartmentProfilePage";
import EventsPage from "./events/EventsPage";
import EventDetailPage from "./events/EventDetailPage";
import EventRegistrationPage from "./events/EventRegistrationPage";
import EventRegistrationConfirmationPage from "./events/EventRegistrationConfirmationPage";
import PublicEventCalendarPage from "./events/PublicEventCalendarPage";
import PublicTicketVerifyPage from "./events/PublicTicketVerifyPage";
import GraduationPage from "./events/GraduationPage";
import { mapEventBannerPath } from "./events/eventBannerKeys";
import { resolveWebsiteMediaUrl } from "../modules/website/website-media";
import { CourseProgramme } from "../types";
import { COURSES_CATALOGUE } from "../data/college";

interface PublicWebsiteProps {
  initialPage?: string;
  initialSlug?: string;
  initialToken?: string;
  initialPortalModalOpen?: boolean;
  onPageChange?: (page: string, slug?: string, token?: string) => void;
  onSwitchToERP: (role: string) => void;
  onLaunchStudentDashboard: () => void;
}

export default function PublicWebsite({
  initialPage = "home",
  initialSlug,
  initialToken,
  initialPortalModalOpen = false,
  onPageChange,
  onSwitchToERP,
  onLaunchStudentDashboard,
}: PublicWebsiteProps) {
  const [currentPage, setCurrentPage] = useState(initialPage);
  const [selectedSlug, setSelectedSlug] = useState<string | undefined>(initialSlug);
  const [selectedToken, setSelectedToken] = useState<string | undefined>(initialToken);
  const [staffCategoryFilter, setStaffCategoryFilter] = useState<string | undefined>(undefined);
  const [academicsLevelFilter, setAcademicsLevelFilter] = useState<string | undefined>(undefined);
  const [academicsDeptFilter, setAcademicsDeptFilter] = useState<string | undefined>(undefined);
  const [eventsDateFilter, setEventsDateFilter] = useState<string | undefined>(undefined);
  const [eventsCategoryFilter, setEventsCategoryFilter] = useState<string | undefined>(undefined);
  const [eventsModeFilter, setEventsModeFilter] = useState<string | undefined>(undefined);
  const [selectedCourse, setSelectedCourse] = useState<CourseProgramme | null>(
    COURSES_CATALOGUE[0]
  );
  const [preferredProgrammeTitle, setPreferredProgrammeTitle] = useState<string | undefined>(
    undefined
  );
  const [isPortalModalOpen, setIsPortalModalOpen] = useState(initialPortalModalOpen);
  const [cookieSettingsOpen, setCookieSettingsOpen] = useState(false);
  const [verifyModalOpen, setVerifyModalOpen] = useState(false);
  const [enquireModalOpen, setEnquireModalOpen] = useState(false);

  React.useEffect(() => {
    setCurrentPage(initialPage);
    setSelectedSlug(initialSlug);
    setSelectedToken(initialToken);
  }, [initialPage, initialSlug, initialToken]);

  React.useEffect(() => {
    if (initialPortalModalOpen) {
      setIsPortalModalOpen(true);
    }
  }, [initialPortalModalOpen]);

  const handleNavigate = (
    page: string,
    slugOrOptions?:
      | string
      | {
          slug?: string;
          token?: string;
          categoryFilter?: string;
          levelFilter?: string;
          departmentFilter?: string;
          dateFilter?: string;
          modeFilter?: string;
        }
  ) => {
    const options =
      typeof slugOrOptions === "string"
        ? { slug: slugOrOptions }
        : slugOrOptions ?? {};

    setCurrentPage(page);
    setSelectedSlug(options.slug);
    setSelectedToken(options.token);
    setStaffCategoryFilter(options.categoryFilter);
    setAcademicsLevelFilter(options.levelFilter);
    setAcademicsDeptFilter(options.departmentFilter);
    setEventsDateFilter(options.dateFilter);
    setEventsCategoryFilter(page === "events" ? options.categoryFilter : undefined);
    setEventsModeFilter(options.modeFilter);
    if (page !== "apply") {
      setPreferredProgrammeTitle(undefined);
    }
    onPageChange?.(page, options.slug, options.token);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSelectCourse = (course: CourseProgramme) => {
    setSelectedCourse(course);
    setCurrentPage("course-details");
    onPageChange?.("course-details");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleApplyCourse = (course: CourseProgramme) => {
    setSelectedCourse(course);
    setPreferredProgrammeTitle(course.title);
    setCurrentPage("apply");
    onPageChange?.("apply");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleApplyProgrammeTitle = (programmeTitle?: string) => {
    if (programmeTitle) {
      const matched = COURSES_CATALOGUE.find(
        (c) =>
          c.title.toLowerCase().includes(programmeTitle.toLowerCase()) ||
          programmeTitle.toLowerCase().includes(c.title.toLowerCase())
      );
      if (matched) setSelectedCourse(matched);
      setPreferredProgrammeTitle(programmeTitle);
    }
    handleNavigate("apply");
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 flex flex-col font-sans">
      {/* Global Header */}
      <WebsiteHeader
        currentPage={currentPage}
        onNavigate={(page, options) => handleNavigate(page, options)}
        onOpenPortalModal={() => setIsPortalModalOpen(true)}
        onSwitchToERP={onSwitchToERP}
      />

      {/* Main Content Area */}
      <main className="flex-1">
        {currentPage === "home" && (
          <Home
            onNavigate={(page) => handleNavigate(page)}
            onSelectCourse={handleSelectCourse}
            onOpenPortalModal={() => setIsPortalModalOpen(true)}
          />
        )}

        {currentPage === "about" && (
          <About
            onNavigate={(page) => handleNavigate(page)}
            onOpenPortalModal={() => setIsPortalModalOpen(true)}
          />
        )}

        {currentPage === "departments" && (
          <DepartmentsPage
            onSelectDepartment={(slug) => handleNavigate("department-details", slug)}
            onSelectStaff={(slug) => handleNavigate("staff-details", slug)}
          />
        )}

        {currentPage === "department-details" && selectedSlug && (
          <DepartmentProfilePage
            slug={selectedSlug}
            onBackToDepartments={() => handleNavigate("departments")}
            onSelectStaff={(slug) => handleNavigate("staff-details", slug)}
            onSelectDepartment={(slug) => handleNavigate("department-details", slug)}
            onApplyForProgramme={handleApplyProgrammeTitle}
          />
        )}

        {currentPage === "our-staff" && (
          <StaffDirectoryPage
            initialCategory={staffCategoryFilter}
            onSelectStaff={(slug) => handleNavigate("staff-details", slug)}
            onSelectDepartment={(slug) => handleNavigate("department-details", slug)}
          />
        )}

        {currentPage === "staff-details" && selectedSlug && (
          <StaffProfilePage
            slug={selectedSlug}
            onBackToDirectory={() => handleNavigate("our-staff")}
            onSelectDepartment={(slug) => handleNavigate("department-details", slug)}
            onEnquireAboutProgramme={() => setEnquireModalOpen(true)}
          />
        )}

        {currentPage === "academics" && (
          <Academics
            initialDepartment={academicsDeptFilter}
            initialLevel={academicsLevelFilter}
            onSelectCourse={handleSelectCourse}
            onApplyCourse={handleApplyCourse}
          />
        )}

        {currentPage === "course-details" && selectedCourse && (
          <CourseDetails
            course={selectedCourse}
            onBack={() => handleNavigate("academics")}
            onApply={handleApplyCourse}
          />
        )}

        {currentPage === "admissions" && (
          <Admissions
            onNavigate={(page) => handleNavigate(page)}
            onOpenPortalModal={() => setIsPortalModalOpen(true)}
          />
        )}

        {currentPage === "apply" && (
          <Apply
            selectedCourse={selectedCourse}
            initialProgrammeName={preferredProgrammeTitle}
            onNavigateToPortalGuide={() => handleNavigate("portal-guide")}
            onLaunchStudentDashboard={onLaunchStudentDashboard}
          />
        )}

        {(currentPage === "campus-life" ||
          currentPage === "campus" ||
          currentPage === "student-life") && <CampusLife />}

        {currentPage === "events" && (
          <EventsPage
            initialFilter={{
              dateFilter: eventsDateFilter,
              category: eventsCategoryFilter,
              mode: eventsModeFilter,
            }}
            resolveBannerUrl={(url, cat) => resolveWebsiteMediaUrl(mapEventBannerPath(url, cat))}
            onSelectEvent={(slug) => handleNavigate("event-details", slug)}
            onRegisterEvent={(eventId) => handleNavigate("event-register", eventId)}
            onLookupTicket={(regId, token) =>
              handleNavigate("event-confirmation", { slug: regId, token })
            }
            onOpenCalendar={() => handleNavigate("events-calendar")}
            onOpenVerifyTicket={() => handleNavigate("events-verify-ticket")}
          />
        )}

        {currentPage === "events-calendar" && (
          <PublicEventCalendarPage
            onSelectEvent={(slug) => handleNavigate("event-details", slug)}
            onRegisterEvent={(eventId) => handleNavigate("event-register", eventId)}
            onBackToEvents={() => handleNavigate("events")}
            onOpenVerifyTicket={() => handleNavigate("events-verify-ticket")}
          />
        )}

        {currentPage === "events-verify-ticket" && (
          <PublicTicketVerifyPage
            initialCode={selectedSlug || ""}
            onBackToEvents={() => handleNavigate("events")}
            onOpenCalendar={() => handleNavigate("events-calendar")}
          />
        )}

        {currentPage === "event-details" && selectedSlug && (
          <EventDetailPage
            slug={selectedSlug}
            resolveBannerUrl={(url, cat) => resolveWebsiteMediaUrl(mapEventBannerPath(url, cat))}
            onBackToEvents={() => handleNavigate("events")}
            onRegisterEvent={(eventId) => handleNavigate("event-register", eventId)}
          />
        )}

        {currentPage === "event-register" && selectedSlug && (
          <EventRegistrationPage
            eventId={selectedSlug}
            onBackToEvent={(slug) => handleNavigate("event-details", slug)}
            onBackToEvents={() => handleNavigate("events")}
            onRegistrationSuccess={(registrationId, token) =>
              handleNavigate("event-confirmation", { slug: registrationId, token })
            }
          />
        )}

        {currentPage === "event-confirmation" && selectedSlug && (
          <EventRegistrationConfirmationPage
            registrationId={selectedSlug}
            initialToken={selectedToken}
            onBackToEvents={() => handleNavigate("events")}
            onSelectEvent={(slug) => handleNavigate("event-details", slug)}
          />
        )}

        {currentPage === "news" && <News />}

        {currentPage === "graduation" && (
          <GraduationPage
            resolveBannerUrl={(url, cat) => resolveWebsiteMediaUrl(mapEventBannerPath(url, cat))}
            onBackToEvents={() => handleNavigate("events")}
            onRegisterEvent={(eventId) => handleNavigate("event-register", eventId)}
            onOpenCalendar={() => handleNavigate("events-calendar")}
            onOpenVerifyTicket={() => handleNavigate("events-verify-ticket")}
            onOpenNews={() => handleNavigate("news")}
          />
        )}

        {currentPage === "resources" && (
          <Resources onOpenPortalModal={() => setIsPortalModalOpen(true)} />
        )}

        {currentPage === "contact" && <Contact />}

        {currentPage === "portal-guide" && (
          <StudentPortalGuide
            onLaunchStudentDashboard={onLaunchStudentDashboard}
            onNavigateToApply={() => handleNavigate("apply")}
            onOpenPortalModal={() => setIsPortalModalOpen(true)}
            onSwitchToERP={onSwitchToERP}
          />
        )}

        {(currentPage === "verify" ||
          currentPage === "privacy-policy" ||
          currentPage === "cookie-policy" ||
          currentPage === "terms" ||
          currentPage === "accessibility" ||
          currentPage === "fees" ||
          currentPage === "sitemap" ||
          currentPage === "not-found") && (
          <PublicGovernancePages
            page={currentPage}
            onNavigate={(page) => handleNavigate(page)}
            onOpenPortalModal={() => setIsPortalModalOpen(true)}
            onOpenCookieSettings={() => setCookieSettingsOpen(true)}
            onSwitchToERP={onSwitchToERP}
          />
        )}
      </main>

      {/* Global Footer */}
      <WebsiteFooter
        onNavigate={handleNavigate}
        onOpenPortalModal={() => setIsPortalModalOpen(true)}
        onSwitchToERP={onSwitchToERP}
        onOpenCookieSettings={() => setCookieSettingsOpen(true)}
        onOpenVerifyModal={() => setVerifyModalOpen(true)}
        onOpenEnquireModal={() => setEnquireModalOpen(true)}
      />

      {/* Interactive Portal Access & Sign-In Modal */}
      <PortalAccessModal
        isOpen={isPortalModalOpen}
        onClose={() => setIsPortalModalOpen(false)}
        onLaunchStudentDashboard={onLaunchStudentDashboard}
        onSwitchToERP={onSwitchToERP}
        onNavigateToApply={() => {
          setIsPortalModalOpen(false);
          handleNavigate("apply");
        }}
      />

      {/* Floating Grounded Chatbot & AI Support Desk (Modules 36 & 39) */}
      <CollegeChatbot
        onNavigateToApply={() => handleNavigate("apply")}
        onOpenPortalModal={() => setIsPortalModalOpen(true)}
      />

      {/* Privacy & Browser Storage Consent (COOKIES.md) */}
      <CookieConsentBanner
        externalOpen={cookieSettingsOpen}
        onExternalClose={() => setCookieSettingsOpen(false)}
        onNavigate={(page) => handleNavigate(page)}
      />

      {/* Public Credential Verify & Admissions CRM Enquiry (/?verify=CODE, /?enquire=1) */}
      <PublicVerifyEnquireModals
        verifyModalOpen={verifyModalOpen}
        onCloseVerify={() => setVerifyModalOpen(false)}
        enquireModalOpen={enquireModalOpen}
        onCloseEnquire={() => setEnquireModalOpen(false)}
      />
    </div>
  );
}
```


---

## `src/website/components/CollegeChatbot.tsx`

```tsx
/**
 * HI-TECH College Academic & Certification Platform
 * Module 36 & 39: Public Website Chatbot & AI Support Centre
 * Controlled RAG, Citation Tags, Multilingual Support & Human Escalation Desk
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  MessageSquare,
  X,
  Send,
  ThumbsUp,
  ThumbsDown,
  ShieldAlert,
  Sparkles,
  UserCheck,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Languages,
  ExternalLink,
  ChevronDown,
  Headphones,
  Paperclip,
  KeyRound,
  Bot,
} from 'lucide-react';
import {
  getOrCreateConversation,
  processUserMessage,
  processUserMessageAsync,
  getGeminiApiKey,
  setGeminiApiKey,
  submitMessageFeedback,
  createEscalation,
  detectLanguage,
  getAIConfig,
} from '../../services/chatbotService';
import {
  ChatbotConversation,
  ChatbotEscalationDepartment,
  ChatbotFeedbackRating,
  ChatbotMessage,
} from '../../types/chatbot';

interface CollegeChatbotProps {
  onNavigateToApply?: () => void;
  onOpenPortalModal?: () => void;
}

export default function CollegeChatbot({
  onNavigateToApply,
  onOpenPortalModal,
}: CollegeChatbotProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [conversation, setConversation] = useState<ChatbotConversation | null>(null);
  const [inputText, setInputText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [selectedLanguage, setSelectedLanguage] = useState<'en' | 'sw'>('en');
  const [showEscalationModal, setShowEscalationModal] = useState(false);
  const [feedbackSuccessMsgId, setFeedbackSuccessMsgId] = useState<string | null>(null);

  // Gemini API Key State
  const [showKeyModal, setShowKeyModal] = useState(false);
  const [geminiKeyInput, setGeminiKeyInput] = useState(() => getGeminiApiKey() || '');
  const [hasGeminiKey, setHasGeminiKey] = useState(() => Boolean(getGeminiApiKey()));

  // Escalation form state
  const [escalationForm, setEscalationForm] = useState({
    visitorName: '',
    visitorEmail: '',
    visitorPhone: '',
    department: 'ADMISSIONS' as ChatbotEscalationDepartment,
    subject: '',
    description: '',
  });
  const [isSubmittingEscalation, setIsSubmittingEscalation] = useState(false);
  const [escalationSuccessTicket, setEscalationSuccessTicket] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Load or initialize active conversation
    const activeConv = getOrCreateConversation();
    setConversation(activeConv);
  }, []);

  useEffect(() => {
    const onOpenChat = () => setIsOpen(true);
    window.addEventListener('hitech:open-chat', onOpenChat);
    return () => window.removeEventListener('hitech:open-chat', onOpenChat);
  }, []);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [conversation?.messages, isOpen, isTyping]);

  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend || inputText).trim();
    if (!text || !conversation) return;

    setInputText('');
    setIsTyping(true);

    try {
      await processUserMessageAsync(conversation.id, text);
    } catch {
      processUserMessage(conversation.id, text);
    }

    const updatedConv = getOrCreateConversation(conversation.id);
    setConversation({ ...updatedConv });
    setIsTyping(false);
  };

  const handleSaveApiKey = (e: React.FormEvent) => {
    e.preventDefault();
    setGeminiApiKey(geminiKeyInput);
    setHasGeminiKey(Boolean(geminiKeyInput.trim()));
    setShowKeyModal(false);
  };

  const handleFeedback = (messageId: string, rating: ChatbotFeedbackRating) => {
    if (!conversation) return;
    submitMessageFeedback(conversation.id, messageId, rating);
    const updatedConv = getOrCreateConversation(conversation.id);
    setConversation({ ...updatedConv });
    setFeedbackSuccessMsgId(messageId);
    setTimeout(() => setFeedbackSuccessMsgId(null), 3000);
  };

  const handleEscalationSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!conversation) return;

    setIsSubmittingEscalation(true);
    setTimeout(() => {
      const ticket = createEscalation({
        conversationId: conversation.id,
        visitorName: escalationForm.visitorName || 'Website Visitor',
        visitorEmail: escalationForm.visitorEmail || 'visitor@example.com',
        visitorPhone: escalationForm.visitorPhone,
        department: escalationForm.department,
        subject: escalationForm.subject || 'Website Support Escalation',
        description: escalationForm.description || 'Request for support follow-up from chatbot.',
      });

      setEscalationSuccessTicket(ticket.ticketNumber);
      setIsSubmittingEscalation(false);

      // Inquire back into the chat as system confirmation
      const systemConfirmMsg: ChatbotMessage = {
        id: `msg-esc-${Date.now()}`,
        conversationId: conversation.id,
        role: 'SYSTEM',
        content: `🎫 Support Ticket Issued: ${ticket.ticketNumber}\nDepartment: ${ticket.department}\nOur staff will review your query and contact you at ${ticket.visitorEmail} within 24 business hours.`,
        createdAt: new Date().toISOString(),
      };

      const conv = getOrCreateConversation(conversation.id);
      conv.messages.push(systemConfirmMsg);
      setConversation({ ...conv });

      setTimeout(() => {
        setShowEscalationModal(false);
        setEscalationSuccessTicket(null);
        setEscalationForm({
          visitorName: '',
          visitorEmail: '',
          visitorPhone: '',
          department: 'ADMISSIONS',
          subject: '',
          description: '',
        });
      }, 2500);
    }, 600);
  };

  const suggestedPrompts = [
    { label: 'How do I apply online?', query: 'How do I submit an application to HI-TECH College online?' },
    { label: 'Admission requirements?', query: 'What are the admission requirements for Certificate and Diploma programmes?' },
    { label: 'Official M-Pesa Fee Paybill?', query: 'How do I pay college fees via M-Pesa?' },
    { label: 'Student Portal login help?', query: 'How do I access the Student Portal or reset my portal password?' },
    { label: 'Accreditation & TVETA status?', query: 'Is HI-TECH College accredited by the government and TVETA?' },
    { label: 'Jinsi ya Kujiunga (Kiswahili)', query: 'Jinsi ya kujiunga na chuo cha HI-TECH College (Kiswahili)?' },
  ];

  return (
    <>
      {/* Floating Launcher Button */}
      <div className="fixed bottom-5 right-5 z-40">
        {!isOpen ? (
          <button
            type="button"
            onClick={() => setIsOpen(true)}
            aria-label="Chat with Dr.IT — Open College Support Assistant"
            className="group flex items-center gap-3 bg-[#087c60] hover:bg-[#05694f] text-white pl-3 pr-5 py-2.5 rounded-full shadow-2xl transition-all duration-200 hover:-translate-y-0.5 border border-[#ffc928] cursor-pointer"
          >
            <div className="w-9 h-9 rounded-full bg-[#ffc928] text-[#061b3d] flex items-center justify-center font-bold shadow-inner">
              <MessageSquare size={19} />
            </div>
            <div className="text-left">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#ffc928] leading-tight">
                HI-TECH Support
              </div>
              <div className="text-xs font-bold text-white leading-tight">
                Chat with Dr.IT
              </div>
            </div>
          </button>
        ) : null}
      </div>

      {/* Floating Chat Modal / Panel */}
      {isOpen && (
        <div className="fixed bottom-5 right-5 z-50 w-[95vw] sm:w-[440px] max-h-[88vh] h-[640px] flex flex-col bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden animate-in fade-in slide-in-from-bottom-6 duration-200">
          {/* Header */}
          <div className="bg-[#153B70] text-white p-4 flex items-center justify-between border-b border-blue-900/40 relative">
            <div className="flex items-center gap-3">
              <div className="relative">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-400 to-amber-300 text-[#092c60] flex items-center justify-center font-black shadow-md">
                  <Sparkles size={20} />
                </div>
                <span className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-400 border-2 border-[#153B70] rounded-full" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-white text-base leading-tight">
                    HI-TECH Support Assistant
                  </h3>
                  <span className="bg-amber-400/20 text-amber-300 text-[10px] px-1.5 py-0.5 rounded font-mono font-bold">
                    TVETA Grounded
                  </span>
                </div>
                <p className="text-[11px] text-blue-200 flex items-center gap-1.5 mt-0.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  Official Institutional Knowledge Desk
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {/* Gemini Key Config */}
              <button
                onClick={() => setShowKeyModal(true)}
                title={hasGeminiKey ? "Gemini 2.5 Active (Click to edit key)" : "Configure Google Gemini AI Key"}
                className={`p-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 border transition ${
                  hasGeminiKey
                    ? 'bg-emerald-600/40 text-emerald-300 border-emerald-400/50'
                    : 'bg-white/10 hover:bg-white/20 text-white border-white/10'
                }`}
              >
                <KeyRound size={13} />
                {hasGeminiKey && <span className="text-[10px] font-bold hidden sm:inline">AI LIVE</span>}
              </button>

              {/* Language Selector */}
              <button
                onClick={() => setSelectedLanguage(selectedLanguage === 'en' ? 'sw' : 'en')}
                title="Toggle Language (English / Kiswahili)"
                className="px-2 py-1 rounded-lg text-xs font-semibold bg-white/10 hover:bg-white/20 text-white flex items-center gap-1 border border-white/10"
              >
                <Languages size={13} />
                <span>{selectedLanguage.toUpperCase()}</span>
              </button>

              {/* Close Button */}
              <button
                onClick={() => setIsOpen(false)}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-blue-200 hover:text-white hover:bg-white/10 transition-colors"
                aria-label="Close Chat"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {/* Institutional Security Notice Disclaimer */}
          <div className="bg-amber-50 border-b border-amber-200/80 px-3.5 py-2 text-[11px] text-amber-900 flex items-start gap-2">
            <ShieldAlert size={15} className="text-amber-700 shrink-0 mt-0.5" />
            <div className="leading-tight">
              <strong>Official Security Notice:</strong> Never share passwords, PINs, OTPs or personal payment transactions here. HI-TECH staff will never ask for your password.
            </div>
          </div>

          {/* Messages Body */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-slate-50/60">
            {conversation?.messages.map((msg) => {
              const isUser = msg.role === 'USER';
              const isSystem = msg.role === 'SYSTEM';

              if (isSystem) {
                return (
                  <div
                    key={msg.id}
                    className="p-3 bg-blue-50 border border-blue-200 rounded-xl text-xs text-blue-900 font-medium whitespace-pre-line shadow-sm"
                  >
                    {msg.content}
                  </div>
                );
              }

              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div className="flex items-center gap-1.5 mb-1 px-1">
                    <span className="text-[10px] font-semibold text-slate-500 uppercase">
                      {isUser ? 'You' : 'HI-TECH Support'}
                    </span>
                    {!isUser && msg.confidence && (
                      <span className="text-[10px] bg-emerald-100 text-emerald-800 font-mono px-1 rounded">
                        Confidence: {(msg.confidence * 100).toFixed(0)}%
                      </span>
                    )}
                  </div>

                  <div
                    className={`max-w-[88%] rounded-2xl p-3.5 text-sm leading-relaxed whitespace-pre-line shadow-sm ${
                      isUser
                        ? 'bg-[#153B70] text-white rounded-br-none'
                        : 'bg-white text-slate-800 border border-slate-200/80 rounded-bl-none'
                    }`}
                  >
                    {msg.content}

                    {/* Citations Tag */}
                    {!isUser && msg.citations && msg.citations.length > 0 && (
                      <div className="mt-2.5 pt-2 border-t border-slate-100 text-[11px] text-slate-500">
                        <div className="font-semibold text-slate-700 flex items-center gap-1 mb-1">
                          <span>📚 Verified Institutional Source:</span>
                        </div>
                        <ul className="space-y-0.5">
                          {msg.citations.map((cite, i) => (
                            <li key={i} className="text-slate-600 bg-slate-100 px-2 py-0.5 rounded text-[10px] inline-block mr-1">
                              {cite}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Feedback Rating (Thumbs Up / Down) */}
                    {!isUser && (
                      <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
                        <span className="text-[10px]">Was this answer accurate?</span>
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => handleFeedback(msg.id, 'HELPFUL')}
                            className={`p-1 rounded hover:bg-slate-100 transition-colors ${
                              msg.feedback === 'HELPFUL' ? 'text-emerald-600 font-bold' : ''
                            }`}
                            title="Helpful & Accurate"
                          >
                            <ThumbsUp size={13} />
                          </button>
                          <button
                            onClick={() => handleFeedback(msg.id, 'NOT_HELPFUL')}
                            className={`p-1 rounded hover:bg-slate-100 transition-colors ${
                              msg.feedback === 'NOT_HELPFUL' ? 'text-rose-600 font-bold' : ''
                            }`}
                            title="Not Helpful / Unresolved"
                          >
                            <ThumbsDown size={13} />
                          </button>
                        </div>
                      </div>
                    )}

                    {feedbackSuccessMsgId === msg.id && (
                      <div className="text-[10px] text-emerald-600 font-medium mt-1">
                        ✓ Thank you! Your feedback helps us improve college records.
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Typing Indicator */}
            {isTyping && (
              <div className="flex items-center gap-2 text-xs text-slate-500 bg-white p-3 rounded-2xl border border-slate-200 max-w-[200px] shadow-sm">
                <div className="flex gap-1">
                  <div className="w-2 h-2 rounded-full bg-blue-600 animate-bounce" />
                  <div className="w-2 h-2 rounded-full bg-blue-600 animate-bounce [animation-delay:0.2s]" />
                  <div className="w-2 h-2 rounded-full bg-blue-600 animate-bounce [animation-delay:0.4s]" />
                </div>
                <span className="text-[11px] font-medium">Consulting Knowledge Base...</span>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Quick Suggested Prompt Chips */}
          <div className="bg-white border-t border-slate-100 px-3 py-2 overflow-x-auto flex gap-1.5 no-scrollbar">
            {suggestedPrompts.map((p, idx) => (
              <button
                key={idx}
                onClick={() => handleSendMessage(p.query)}
                className="whitespace-nowrap px-2.5 py-1 text-xs rounded-full bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-slate-700 border border-slate-200 transition-colors"
              >
                {p.label}
              </button>
            ))}
          </div>

          {/* Escalation Request Action Bar */}
          <div className="bg-slate-100/70 border-t border-slate-200 px-3 py-1.5 flex items-center justify-between text-xs">
            <span className="text-[11px] text-slate-500">Need specific human assistance?</span>
            <button
              onClick={() => setShowEscalationModal(true)}
              className="text-[#153B70] hover:text-[#d92332] font-semibold flex items-center gap-1 text-[11px] bg-white px-2 py-0.5 rounded border border-slate-200 shadow-2xs"
            >
              <Headphones size={12} />
              <span>Request Human Escalation</span>
            </button>
          </div>

          {/* Input Bar */}
          <div className="p-3 bg-white border-t border-slate-200 flex items-center gap-2">
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
              placeholder={
                selectedLanguage === 'sw'
                  ? 'Uliza kuhusu kozi, ada, au udahili...'
                  : 'Ask about courses, fees, admissions, exams...'
              }
              className="flex-1 bg-slate-100 text-slate-800 placeholder-slate-400 text-sm px-3.5 py-2.5 rounded-xl border border-transparent focus:border-[#153B70] focus:bg-white focus:outline-none transition-all"
            />
            <button
              onClick={() => handleSendMessage()}
              disabled={!inputText.trim() || isTyping}
              className="p-2.5 bg-[#153B70] text-white rounded-xl hover:bg-[#092c60] disabled:opacity-40 disabled:hover:bg-[#153B70] transition-colors shadow-sm"
              aria-label="Send message"
            >
              <Send size={16} />
            </button>
          </div>
        </div>
      )}

      {/* Escalation Ticket Modal */}
      {showEscalationModal && (
        <div className="fixed inset-0 z-60 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-lg w-full overflow-hidden border border-slate-200 animate-in fade-in zoom-in-95 duration-200">
            <div className="bg-[#153B70] text-white p-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-amber-400 text-[#092c60] flex items-center justify-center font-bold">
                  <Headphones size={18} />
                </div>
                <div>
                  <h4 className="font-bold text-sm">Escalate to Official Support Desk</h4>
                  <p className="text-[11px] text-blue-200">
                    Direct routing to Admissions, Finance, or Registrar offices
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowEscalationModal(false)}
                className="text-white/70 hover:text-white"
              >
                <X size={18} />
              </button>
            </div>

            {escalationSuccessTicket ? (
              <div className="p-6 text-center space-y-3">
                <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
                  <CheckCircle2 size={28} />
                </div>
                <h5 className="font-bold text-slate-900 text-lg">Ticket Registered Successfully!</h5>
                <p className="text-sm text-slate-600">
                  Your official ticket reference number is:
                </p>
                <div className="bg-slate-100 py-2 px-4 rounded-xl font-mono text-base font-bold text-[#153B70] inline-block border border-slate-300">
                  {escalationSuccessTicket}
                </div>
                <p className="text-xs text-slate-500">
                  An institutional representative will follow up via email or SMS within 24-48 business hours.
                </p>
              </div>
            ) : (
              <form onSubmit={handleEscalationSubmit} className="p-5 space-y-3.5">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={escalationForm.visitorName}
                      onChange={(e) =>
                        setEscalationForm({ ...escalationForm, visitorName: e.target.value })
                      }
                      placeholder="e.g. Kelvin Mutiso"
                      className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-[#153B70]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Email Address *
                    </label>
                    <input
                      type="email"
                      required
                      value={escalationForm.visitorEmail}
                      onChange={(e) =>
                        setEscalationForm({ ...escalationForm, visitorEmail: e.target.value })
                      }
                      placeholder="e.g. kelvin@gmail.com"
                      className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-[#153B70]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Phone Number (Optional)
                    </label>
                    <input
                      type="tel"
                      value={escalationForm.visitorPhone}
                      onChange={(e) =>
                        setEscalationForm({ ...escalationForm, visitorPhone: e.target.value })
                      }
                      placeholder="+254 7XX XXX XXX"
                      className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-[#153B70]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Department Routing *
                    </label>
                    <select
                      value={escalationForm.department}
                      onChange={(e) =>
                        setEscalationForm({
                          ...escalationForm,
                          department: e.target.value as ChatbotEscalationDepartment,
                        })
                      }
                      className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-[#153B70] bg-white"
                    >
                      <option value="ADMISSIONS">Admissions &amp; Enrolments</option>
                      <option value="FINANCE">Finance &amp; Fee Payments</option>
                      <option value="ACADEMICS">Academic Operations &amp; Faculty</option>
                      <option value="EXAMINATIONS">Examinations &amp; CBT</option>
                      <option value="ICT_SUPPORT">ICT Support &amp; Portal Passwords</option>
                      <option value="GENERAL">General Inquiries &amp; Campuses</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Subject Summary *
                  </label>
                  <input
                    type="text"
                    required
                    value={escalationForm.subject}
                    onChange={(e) =>
                      setEscalationForm({ ...escalationForm, subject: e.target.value })
                    }
                    placeholder="Brief description of your enquiry"
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-[#153B70]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Detailed Inquiry *
                  </label>
                  <textarea
                    required
                    rows={3}
                    value={escalationForm.description}
                    onChange={(e) =>
                      setEscalationForm({ ...escalationForm, description: e.target.value })
                    }
                    placeholder="Provide relevant information (e.g. application reference or question details)..."
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 focus:outline-none focus:border-[#153B70]"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => setShowEscalationModal(false)}
                    className="px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 rounded-lg transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmittingEscalation}
                    className="px-4 py-2 text-xs font-bold bg-[#153B70] text-white hover:bg-[#092c60] rounded-lg transition-colors flex items-center gap-1.5 shadow-sm"
                  >
                    {isSubmittingEscalation ? 'Registering Ticket...' : 'Submit Escalation Ticket'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* GEMINI API KEY CONFIGURATION MODAL */}
      {showKeyModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-sm w-full p-6 space-y-4 border border-slate-200 animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Bot size={18} className="text-blue-600" />
                Google Gemini API Key
              </h3>
              <button
                onClick={() => setShowKeyModal(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded-lg"
              >
                <X size={16} />
              </button>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Enable real-time dynamic conversational AI (Gemini 2.5 Flash) alongside the college's approved knowledge base.
            </p>

            <form onSubmit={handleSaveApiKey} className="space-y-3">
              <div>
                <label className="text-[11px] font-semibold text-slate-700 block mb-1">
                  Gemini API Key:
                </label>
                <input
                  type="password"
                  value={geminiKeyInput}
                  onChange={(e) => setGeminiKeyInput(e.target.value)}
                  placeholder="AIzaSy..."
                  className="w-full text-xs font-mono p-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="flex items-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setGeminiKeyInput('');
                    setGeminiApiKey('');
                    setHasGeminiKey(false);
                    setShowKeyModal(false);
                  }}
                  className="flex-1 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 rounded-lg transition"
                >
                  Clear Key
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg shadow transition"
                >
                  Save &amp; Activate
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
```


---

## `src/website/components/CookieConsentBanner.tsx`

```tsx
import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Cookie,
  FileText,
  Megaphone,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import {
  CONSENT_VERSION,
  ConsentNoticeReason,
  ConsentRecord,
  CookiePreferences,
  DEFAULT_COOKIE_PREFERENCES,
  STORAGE_INVENTORY,
  getConsentNoticeReason,
  getConsentRecord,
  getPreferencesFromRecord,
  initializeAnalytics,
  initializeMarketing,
  saveConsentPreferences,
  syncConsentGates,
  withdrawOptionalConsent,
} from '../../lib/consent';

interface CookieConsentBannerProps {
  externalOpen?: boolean;
  onExternalClose?: () => void;
  onNavigate?: (page: string) => void;
}

export default function CookieConsentBanner({
  externalOpen = false,
  onExternalClose,
  onNavigate,
}: CookieConsentBannerProps) {
  const [record, setRecord] = useState<ConsentRecord | null>(() => getConsentRecord());
  const [noticeReason, setNoticeReason] = useState<ConsentNoticeReason>(() =>
    getConsentNoticeReason()
  );
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showInventory, setShowInventory] = useState(false);
  const [preferences, setPreferences] = useState<CookiePreferences>(() =>
    getPreferencesFromRecord(getConsentRecord())
  );
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    syncConsentGates();
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    if (params.get('cookies') === '1' || externalOpen) {
      setPreferences(getPreferencesFromRecord(getConsentRecord()));
      setShowSettingsModal(true);
    }
  }, [externalOpen]);

  useEffect(() => {
    if (!showSettingsModal) return;
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowSettingsModal(false);
        onExternalClose?.();
      }
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [showSettingsModal, onExternalClose]);

  const handleCloseSettings = () => {
    setShowSettingsModal(false);
    onExternalClose?.();
  };

  const applyConsent = (
    nextPrefs: Pick<CookiePreferences, 'functional' | 'analytics' | 'marketing'>,
    message: string,
    action?: 'accept_all' | 'reject_optional' | 'customize' | 'withdraw'
  ) => {
    const saved = saveConsentPreferences(nextPrefs, action);
    setRecord(saved);
    setNoticeReason(null);
    setPreferences(getPreferencesFromRecord(saved));
    if (saved.analytics) {
      initializeAnalytics();
    }
    if (saved.marketing) {
      initializeMarketing();
    }
    setStatusMessage(message);
    setTimeout(() => setStatusMessage(null), 4200);
    handleCloseSettings();
  };

  const handleAcceptAll = () => {
    applyConsent(
      { functional: true, analytics: true, marketing: true },
      'All cookie categories enabled. You can update or withdraw consent anytime via Cookie Settings.',
      'accept_all'
    );
  };

  const handleRejectOptional = () => {
    applyConsent(
      { functional: false, analytics: false, marketing: false },
      'Only strictly necessary cookies remain active. Optional trackers and preference keys were blocked.',
      'reject_optional'
    );
  };

  const handleWithdrawConsent = () => {
    const withdrawn = withdrawOptionalConsent();
    setRecord(withdrawn);
    setNoticeReason(null);
    setPreferences(getPreferencesFromRecord(withdrawn));
    setStatusMessage(
      'Optional consent withdrawn. Analytics/marketing scripts stopped and optional storage cleared.'
    );
    setTimeout(() => setStatusMessage(null), 4500);
    handleCloseSettings();
  };

  const handleSaveCustom = () => {
    applyConsent(
      {
        functional: preferences.functional,
        analytics: preferences.analytics,
        marketing: preferences.marketing,
      },
      'Your custom privacy preferences have been saved.',
      'customize'
    );
  };

  const openPolicyPage = (page: string) => {
    handleCloseSettings();
    if (onNavigate) {
      onNavigate(page);
    } else if (typeof window !== 'undefined') {
      window.location.href = `/${page}`;
    }
  };

  const toggleCategory = (key: 'functional' | 'analytics' | 'marketing') => {
    setPreferences((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const hasAnyOptionalEnabled = Boolean(
    record && (record.functional || record.analytics || record.marketing)
  );

  return (
    <>
      {/* Permanent floating Cookie Settings button so withdrawal is effortless */}
      <button
        type="button"
        onClick={() => {
          setPreferences(getPreferencesFromRecord(record));
          setShowSettingsModal(true);
        }}
        className="fixed bottom-4 left-4 z-40 inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white/95 px-3.5 py-2 text-xs font-extrabold text-[#102D50] shadow-lg backdrop-blur transition hover:border-[#1769AA] hover:bg-[#F5EBDD]/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA]"
        title="Manage Cookie & Privacy Preferences"
        aria-label="Cookie Settings"
      >
        <Cookie className="h-4 w-4 text-[#B83232]" aria-hidden="true" />
        <span className="hidden sm:inline">Cookie Settings</span>
      </button>

      {/* Accessible status confirmation toast */}
      {statusMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-16 left-4 z-50 flex max-w-sm items-center gap-2.5 rounded-xl border border-blue-800 bg-[#102D50] px-4 py-3 text-xs text-white shadow-xl"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Initial Cookie Consent Banner (shown until visitor records valid current-version consent) */}
      {!record && !showSettingsModal && (
        <aside
          role="region"
          aria-label="Cookie consent notice"
          className="fixed bottom-4 left-4 right-4 z-40 rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl md:left-6 md:right-auto md:max-w-2xl"
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-blue-100 bg-[#F4F7FB] text-[#102D50]">
              <Cookie className="h-5 w-5 text-[#1769AA]" aria-hidden="true" />
            </div>

            <div className="flex-1 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-black tracking-tight text-[#102D50]">
                  Your Privacy Matters
                </h3>
                <span className="rounded-md bg-[#F5EBDD] px-2 py-0.5 font-mono text-[10px] font-bold text-[#102D50]">
                  Policy {CONSENT_VERSION}
                </span>
              </div>

              {noticeReason && (
                <div className="flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-900">
                  <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
                  <span>
                    {noticeReason === 'policy_updated'
                      ? 'Our Cookie & Storage Policy version changed. Please confirm your preferences.'
                      : 'Your previous 12-month cookie consent expired. Please confirm your preferences.'}
                  </span>
                </div>
              )}

              <p className="text-xs leading-relaxed text-slate-600">
                HI-TECH College uses strictly necessary cookies to keep the portal secure, and
                blocks optional functional, analytics, and outreach scripts until you grant
                permission. Read our{' '}
                <button
                  type="button"
                  onClick={() => openPolicyPage('privacy-policy')}
                  className="font-bold text-[#1769AA] underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA]"
                >
                  Privacy Policy
                </button>{' '}
                and{' '}
                <button
                  type="button"
                  onClick={() => openPolicyPage('cookie-policy')}
                  className="font-bold text-[#1769AA] underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA]"
                >
                  Cookie Policy
                </button>{' '}
                or open{' '}
                <button
                  type="button"
                  onClick={() => {
                    setPreferences(DEFAULT_COOKIE_PREFERENCES);
                    setShowSettingsModal(true);
                  }}
                  className="font-bold text-[#1769AA] underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA]"
                >
                  Cookie Settings
                </button>
                .
              </p>

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setPreferences(getPreferencesFromRecord(record));
                    setShowSettingsModal(true);
                  }}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs font-extrabold text-[#102D50] transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA]"
                >
                  <SlidersHorizontal className="h-3.5 w-3.5 text-[#1769AA]" aria-hidden="true" />
                  <span>Customize</span>
                </button>

                <button
                  type="button"
                  onClick={handleRejectOptional}
                  className="min-h-[38px] flex-1 rounded-xl border-2 border-[#102D50] bg-white px-4 py-2 text-center text-xs font-extrabold text-[#102D50] transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA] sm:flex-none"
                >
                  Reject Optional
                </button>

                <button
                  type="button"
                  onClick={handleAcceptAll}
                  className="min-h-[38px] flex-1 rounded-xl border-2 border-[#102D50] bg-[#102D50] px-4 py-2 text-center text-xs font-extrabold text-white transition hover:bg-[#1769AA] hover:border-[#1769AA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA] sm:flex-none"
                >
                  Accept All
                </button>
              </div>
            </div>
          </div>
        </aside>
      )}

      {/* Privacy Preferences & Script Blocking Modal */}
      {showSettingsModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#071934]/65 p-4 backdrop-blur-sm"
          role="presentation"
          onClick={handleCloseSettings}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="cookie-preferences-title"
            className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between border-b border-slate-200 bg-[#102D50] px-6 py-4 text-white">
              <div className="flex items-start gap-3">
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/10 text-[#F5EBDD]">
                  <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 id="cookie-preferences-title" className="text-base font-black tracking-tight">
                    Privacy Preferences
                  </h2>
                  <p className="mt-0.5 text-xs text-blue-100">
                    Policy {CONSENT_VERSION} · Optional scripts are blocked unless explicitly enabled.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCloseSettings}
                className="rounded-lg p-1.5 text-blue-100 transition hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                aria-label="Close privacy preferences"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>

            {/* Category Toggles & Storage Inventory */}
            <div className="space-y-4 overflow-y-auto p-6 text-xs text-slate-700">
              {/* 1. Strictly Necessary */}
              <div className="flex items-start justify-between gap-4 rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                    <strong className="text-sm font-extrabold text-[#102D50]">
                      Strictly Necessary Cookies
                    </strong>
                    <span className="rounded-md bg-emerald-700 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                      Always On
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-600">
                    Essential for portal sign-in security, session renewal, and remembering your
                    consent status. These cannot be disabled.
                  </p>
                </div>
              </div>

              {/* 2. Functional Cookies */}
              <div className="flex items-start justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/80 p-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <SlidersHorizontal className="h-4 w-4 text-[#1769AA]" aria-hidden="true" />
                    <strong className="text-sm font-extrabold text-[#102D50]">
                      Functional Cookies
                    </strong>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                        preferences.functional
                          ? 'bg-blue-100 text-[#102D50]'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {preferences.functional ? 'Allowed' : 'Blocked'}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-600">
                    Remembers portal display theme, accessibility text scaling, and interactive
                    learning canvas preferences. Disabling deletes these browser keys.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={preferences.functional}
                  aria-label="Toggle Functional Cookies"
                  onClick={() => toggleCategory('functional')}
                  className={`relative mt-1 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA] focus-visible:ring-offset-2 ${
                    preferences.functional ? 'bg-[#1769AA]' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${
                      preferences.functional ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {/* 3. Analytics Cookies */}
              <div className="flex items-start justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/80 p-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <BarChart3 className="h-4 w-4 text-[#1769AA]" aria-hidden="true" />
                    <strong className="text-sm font-extrabold text-[#102D50]">
                      Analytics Cookies
                    </strong>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                        preferences.analytics
                          ? 'bg-blue-100 text-[#102D50]'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {preferences.analytics ? 'Allowed' : 'Blocked'}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-600">
                    Helps improve campus website navigation and programme discoverability through
                    anonymized usage metrics only after approval.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={preferences.analytics}
                  aria-label="Toggle Analytics Cookies"
                  onClick={() => toggleCategory('analytics')}
                  className={`relative mt-1 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA] focus-visible:ring-offset-2 ${
                    preferences.analytics ? 'bg-[#1769AA]' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${
                      preferences.analytics ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {/* 4. Marketing Cookies */}
              <div className="flex items-start justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/80 p-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Megaphone className="h-4 w-4 text-[#B83232]" aria-hidden="true" />
                    <strong className="text-sm font-extrabold text-[#102D50]">
                      Marketing Cookies
                    </strong>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                        preferences.marketing
                          ? 'bg-blue-100 text-[#102D50]'
                          : 'bg-slate-200 text-slate-600'
                      }`}
                    >
                      {preferences.marketing ? 'Allowed' : 'Blocked'}
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-600">
                    Blocked by default. Used only to measure public intake campaign referrals and
                    admission open-day announcements when explicitly consented.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={preferences.marketing}
                  aria-label="Toggle Marketing Cookies"
                  onClick={() => toggleCategory('marketing')}
                  className={`relative mt-1 inline-flex h-6 w-11 shrink-0 items-center rounded-full transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA] focus-visible:ring-offset-2 ${
                    preferences.marketing ? 'bg-[#1769AA]' : 'bg-slate-300'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition ${
                      preferences.marketing ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              {/* Expandable Single-Source Storage Inventory */}
              <div className="rounded-xl border border-slate-200 bg-white">
                <button
                  type="button"
                  onClick={() => setShowInventory((prev) => !prev)}
                  className="flex w-full items-center justify-between px-4 py-3 text-left text-xs font-extrabold text-[#102D50] transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA]"
                  aria-expanded={showInventory}
                >
                  <span className="flex items-center gap-2">
                    <FileText className="h-4 w-4 text-[#1769AA]" aria-hidden="true" />
                    <span>View Browser Storage Inventory &amp; ODPC Compliance</span>
                  </span>
                  {showInventory ? (
                    <ChevronUp className="h-4 w-4 text-slate-500" aria-hidden="true" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-slate-500" aria-hidden="true" />
                  )}
                </button>

                {showInventory && (
                  <div className="space-y-3 border-t border-slate-200 p-4">
                    <div className="overflow-x-auto rounded-lg border border-slate-200">
                      <table className="w-full border-collapse text-left">
                        <thead>
                          <tr className="bg-slate-100 text-[10px] font-extrabold uppercase tracking-wider text-slate-600">
                            <th className="px-3 py-2">Name</th>
                            <th className="px-3 py-2">Kind</th>
                            <th className="px-3 py-2">Category</th>
                            <th className="px-3 py-2">Purpose</th>
                            <th className="px-3 py-2">Lifetime</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 text-[11px]">
                          {STORAGE_INVENTORY.map((item) => (
                            <tr key={item.name} className="hover:bg-slate-50">
                              <td className="px-3 py-2 font-mono font-bold text-[#102D50]">
                                {item.name}
                              </td>
                              <td className="px-3 py-2 text-slate-600">{item.kind}</td>
                              <td className="px-3 py-2">
                                <span
                                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                    item.category === 'strictly_necessary'
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : 'bg-blue-100 text-blue-800'
                                  }`}
                                >
                                  {item.category === 'strictly_necessary'
                                    ? 'Necessary'
                                    : 'Functional'}
                                </span>
                              </td>
                              <td className="px-3 py-2 text-slate-600">{item.purpose}</td>
                              <td className="px-3 py-2 text-slate-500">{item.lifetime}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <p className="rounded-lg border border-amber-200 bg-[#F5EBDD]/70 p-3 text-[11px] leading-relaxed text-[#102D50]">
                      <strong>Kenya Data Protection Act, 2019 Notice:</strong> Optional script gates
                      stay blocked unless consented, and consent expires after 12 months or any
                      policy update. Contact{' '}
                      <span className="font-mono font-bold">dpo@hitech.ac.ke</span> for institutional
                      privacy inquiries.
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Modal Footer Actions */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4">
              <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-slate-600">
                <button
                  type="button"
                  onClick={() => openPolicyPage('privacy-policy')}
                  className="font-bold text-[#1769AA] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA]"
                >
                  Privacy Policy
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => openPolicyPage('cookie-policy')}
                  className="font-bold text-[#1769AA] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA]"
                >
                  Cookie Policy
                </button>
                {record && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums text-slate-500">
                      Expires {new Date(record.expiresAt).toLocaleDateString()}
                    </span>
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {hasAnyOptionalEnabled ? (
                  <button
                    type="button"
                    onClick={handleWithdrawConsent}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-extrabold text-[#B83232] transition hover:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B83232]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Withdraw Consent</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleRejectOptional}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-extrabold text-[#102D50] transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA]"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Reject Optional</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleSaveCustom}
                  className="min-h-[38px] rounded-xl border border-[#1769AA] bg-white px-4 py-2 text-xs font-extrabold text-[#1769AA] transition hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA]"
                >
                  Save My Preferences
                </button>
                <button
                  type="button"
                  onClick={handleAcceptAll}
                  className="min-h-[38px] rounded-xl bg-[#102D50] px-4 py-2 text-xs font-extrabold text-white transition hover:bg-[#1769AA] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA]"
                >
                  Accept All
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
```


---

## `src/website/components/CourseCard.tsx`

```tsx
import React from "react";
import {
  Clock,
  Award,
  BookOpen,
  ArrowRight,
  CheckCircle2,
  Calendar,
} from "lucide-react";
import { CourseProgramme } from "../../types";

interface CourseCardProps {
  course: CourseProgramme;
  onSelect: (course: CourseProgramme) => void;
  onApply: (course: CourseProgramme) => void;
}

export default function CourseCard({ course, onSelect, onApply }: CourseCardProps) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 hover:border-blue-400 transition-all duration-200 hover:shadow-lg flex flex-col justify-between overflow-hidden group">
      {/* Top Banner & Badges */}
      <div className="p-6 pb-4">
        <div className="flex items-center justify-between gap-2 mb-3">
          <span className="text-[11px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-800 border border-blue-200">
            {course.examiningBody}
          </span>
          <span className="text-xs font-semibold px-2 py-0.5 rounded text-slate-600 bg-slate-100">
            {course.level}
          </span>
        </div>

        {/* Course Code & Title */}
        <div className="text-xs font-mono text-slate-500 mb-1">{course.code}</div>
        <h3
          onClick={() => onSelect(course)}
          className="font-bold text-lg text-slate-900 group-hover:text-[#153b70] transition-colors cursor-pointer line-clamp-2"
        >
          {course.title}
        </h3>

        {/* Overview snippet */}
        <p className="text-slate-600 text-xs mt-2.5 line-clamp-2 leading-relaxed">
          {course.overview}
        </p>

        {/* Metadata Details */}
        <div className="mt-4 pt-3 border-t border-slate-100 space-y-2 text-xs text-slate-600">
          <div className="flex items-center gap-2">
            <Clock className="w-3.5 h-3.5 text-blue-600 shrink-0" />
            <span>Duration: <strong>{course.duration}</strong></span>
          </div>
          <div className="flex items-center gap-2">
            <Calendar className="w-3.5 h-3.5 text-red-500 shrink-0" />
            <span>Intake: <strong>{course.intake.join(", ")}</strong></span>
          </div>
          <div className="flex items-center gap-2">
            <Award className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            <span className="truncate">Min Entry: <strong>{course.minimumRequirements}</strong></span>
          </div>
        </div>
      </div>

      {/* Footer Pricing & CTA */}
      <div className="p-5 pt-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-3">
        <div>
          <div className="text-[10px] uppercase font-bold text-slate-500 tracking-wider">Tuition</div>
          <div className="text-sm font-extrabold text-[#153b70]">
            KES {course.tuitionPerTerm.toLocaleString()}{" "}
            <span className="text-[10px] font-normal text-slate-500">/ term</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => onSelect(course)}
            className="text-xs font-semibold text-slate-700 hover:text-[#153b70] px-2.5 py-1.5 transition"
          >
            Details
          </button>
          <button
            onClick={() => onApply(course)}
            className="bg-[#153b70] hover:bg-[#0f274a] text-white text-xs font-bold px-3.5 py-2 rounded-lg transition flex items-center gap-1 shadow-sm"
          >
            <span>Apply</span>
            <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>
  );
}
```


---

## `src/website/components/Hero.tsx`

```tsx
import React, { useEffect, useState } from "react";
import {
  GraduationCap,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Lock,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
} from "lucide-react";
import { useTheme } from "../../context/ThemeContext";
import computingLabImg from "../../assets/images/hitech_computing_lab_1794981896260.jpg";
import innovationHubImg from "../../assets/images/hitech_innovation_campus_1794981896251.jpg";
import campusBannerImg from "../../assets/images/campus_hero_banner_1794587290452.jpg";
import libraryPromoImg from "../../assets/images/student_library_promo_1794587291004.jpg";
import studentPortraitImg from "../../assets/images/student_profile_portrait_1794587291385.jpg";

interface HeroProps {
  onNavigate: (page: string) => void;
  onOpenPortalModal: () => void;
}

interface HeroCampusSlide {
  id: string;
  image: string;
  alt: string;
  tag: string;
  title: string;
  caption: string;
}

const CAMPUS_SLIDES: HeroCampusSlide[] = [
  {
    id: "ai-lab",
    image: computingLabImg,
    alt: "HI-TECH College students collaborating at dual-monitor workstations in the AI and Computer Science Laboratory",
    tag: "AI & COMPUTING LAB",
    title: "38+ Dual-Screen Practical Labs",
    caption: "Hands-on software engineering, cloud, and AI model training",
  },
  {
    id: "innovation-hub",
    image: innovationHubImg,
    alt: "Students walking across the landscaped courtyard outside the HI-TECH College Innovation Hub at golden hour",
    tag: "INNOVATION HUB",
    title: "Modern Digital Campus",
    caption: "Nairobi, Mombasa & Kisumu learning centres with high-speed Wi-Fi",
  },
  {
    id: "digital-library",
    image: libraryPromoImg,
    alt: "HI-TECH College students studying with laptops inside the modern digital library and resource centre",
    tag: "DIGITAL LIBRARY",
    title: "24/7 E-Resources & Study Commons",
    caption: "Thousands of technical texts, KNEC past papers, and IEEE journals",
  },
  {
    id: "main-campus",
    image: campusBannerImg,
    alt: "Panoramic architectural view of the HI-TECH College main academic complex",
    tag: "MAIN CAMPUS",
    title: "TVETA & KNEC Accredited Excellence",
    caption: "Industry-aligned diplomas and certificates since 2012",
  },
];

export default function Hero({ onNavigate, onOpenPortalModal }: HeroProps) {
  const { reducedMotion } = useTheme();
  const [activeSlide, setActiveSlide] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const currentSlide = CAMPUS_SLIDES[activeSlide];
  const autoPlayActive = !isPaused && !reducedMotion;

  useEffect(() => {
    if (!autoPlayActive) return;
    const timer = window.setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % CAMPUS_SLIDES.length);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [autoPlayActive]);

  const handlePrevSlide = () => {
    setActiveSlide((prev) => (prev - 1 + CAMPUS_SLIDES.length) % CAMPUS_SLIDES.length);
  };

  const handleNextSlide = () => {
    setActiveSlide((prev) => (prev + 1) % CAMPUS_SLIDES.length);
  };

  return (
    <div className="relative bg-[#0d2345] text-white overflow-hidden">
      {/* Animated Ambient Campus Backdrop */}
      <div className="absolute inset-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
        {CAMPUS_SLIDES.map((slide, index) => (
          <img
            key={slide.id}
            src={slide.image}
            alt=""
            referrerPolicy="no-referrer"
            className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-700 ease-out ${
              index === activeSlide ? "opacity-25 hero-ken-burns" : "opacity-0"
            }`}
          />
        ))}
        <div className="absolute inset-0 bg-gradient-to-r from-[#07162c]/95 via-[#0d2345]/88 to-[#0d2345]/75" />
        <div className="absolute inset-0 opacity-15 bg-[radial-gradient(#ffffff_1px,transparent_1px)] [background-size:20px_20px]" />
      </div>

      {/* Hero Content Container */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-10 pb-14 lg:pt-14 lg:pb-20 relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Column: Headlines, Call to Actions & Campus Visual Strip */}
          <div className="lg:col-span-6 space-y-6 text-center lg:text-left">
            {/* Accreditation Kicker */}
            <div className="hero-fade-up inline-flex items-center gap-2 text-blue-200 text-xs font-semibold">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Government Registered &amp; TVETA Accredited College</span>
            </div>

            {/* Main Headline */}
            <h1 className="hero-fade-up hero-delay-1 text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-tight">
              Shape the Future of <br className="hidden sm:inline" />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-300 via-sky-200 to-white">
                Technology &amp; Innovation
              </span>
            </h1>

            {/* Subheading */}
            <p className="hero-fade-up hero-delay-2 text-base sm:text-lg text-slate-200 max-w-2xl mx-auto lg:mx-0 leading-relaxed">
              Equip yourself with industry-validated diplomas and certificates in Computing, Artificial Intelligence, Business Management, and Engineering. Join over 4,800 students on a modern digital campus.
            </p>

            {/* Action Buttons */}
            <div className="hero-fade-up hero-delay-2 flex flex-wrap items-center justify-center lg:justify-start gap-3.5 pt-1">
              <button
                type="button"
                onClick={() => onNavigate("apply")}
                className="bg-[#d92332] hover:bg-[#b81d2a] text-white px-6 py-3.5 rounded-xl font-bold text-sm tracking-wide transition-all duration-200 hover:-translate-y-0.5 shadow-lg shadow-red-950/40 flex items-center gap-2 group cursor-pointer"
              >
                <span>Apply for 2026 Intake</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform duration-200" />
              </button>

              <button
                type="button"
                onClick={onOpenPortalModal}
                className="bg-white/10 hover:bg-white/20 text-white border border-white/25 px-5 py-3.5 rounded-xl font-semibold text-sm transition-all duration-200 hover:-translate-y-0.5 flex items-center gap-2 cursor-pointer backdrop-blur-sm"
              >
                <Lock className="w-4 h-4 text-amber-300" />
                <span>Student Portal Login</span>
              </button>

              <button
                type="button"
                onClick={() => onNavigate("academics")}
                className="text-slate-200 hover:text-white px-3 py-3 text-sm font-semibold transition-colors underline underline-offset-4 cursor-pointer"
              >
                Explore Programmes
              </button>
            </div>

            {/* Trust Points */}
            <div className="hero-fade-up hero-delay-3 pt-2 flex flex-wrap items-center justify-center lg:justify-start gap-y-2 gap-x-6 text-xs text-slate-200">
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>TVET CDACC &amp; KNEC Certified</span>
              </div>
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Flexible Day &amp; Evening Classes</span>
              </div>
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Instant Reg No &amp; Portal Access</span>
              </div>
            </div>

            {/* Interactive Campus Photo Selector Strip */}
            <div className="hero-fade-up hero-delay-3 pt-3">
              <div className="grid grid-cols-4 gap-2.5 max-w-lg mx-auto lg:mx-0">
                {CAMPUS_SLIDES.map((slide, idx) => {
                  const isActive = idx === activeSlide;
                  return (
                    <button
                      key={slide.id}
                      type="button"
                      onClick={() => setActiveSlide(idx)}
                      aria-label={`View campus showcase: ${slide.title}`}
                      aria-pressed={isActive}
                      className={`group relative rounded-xl overflow-hidden aspect-video border transition-all duration-200 cursor-pointer focus-visible:ring-2 focus-visible:ring-sky-300 ${
                        isActive
                          ? "border-sky-300 ring-2 ring-sky-400/50 scale-[1.03] shadow-lg"
                          : "border-white/20 opacity-75 hover:opacity-100 hover:border-white/50"
                      }`}
                    >
                      <img
                        src={slide.image}
                        alt={slide.alt}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                      />
                      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/85 to-transparent px-1.5 py-1 text-[9px] font-bold tracking-wide text-white truncate block text-left">
                        {slide.tag}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Column: Animated Campus Image Showcase & Portal Gateway Card */}
          <div className="lg:col-span-6 hero-fade-up hero-delay-2">
            <div className="bg-gradient-to-b from-white/12 to-white/5 border border-white/20 rounded-2xl p-4 sm:p-5 backdrop-blur-md shadow-2xl space-y-4">
              {/* Live Crossfading Campus Photography Carousel */}
              <div className="relative rounded-xl overflow-hidden aspect-video bg-slate-950 border border-white/15 group">
                {CAMPUS_SLIDES.map((slide, idx) => (
                  <img
                    key={slide.id}
                    src={slide.image}
                    alt={slide.alt}
                    referrerPolicy="no-referrer"
                    className={`absolute inset-0 w-full h-full object-cover transition-all duration-700 ease-out ${
                      idx === activeSlide
                        ? "opacity-100 scale-100"
                        : "opacity-0 scale-105 pointer-events-none"
                    }`}
                  />
                ))}

                {/* Editorial Gradient Scrim */}
                <div className="absolute inset-0 bg-gradient-to-t from-[#07162c]/95 via-[#07162c]/25 to-transparent pointer-events-none" />

                {/* Top Overlay Label & Playback Controls */}
                <div className="absolute top-3 inset-x-3 flex items-center justify-between gap-2">
                  <span className="text-sky-200 text-[11px] font-semibold tracking-wide drop-shadow">
                    {currentSlide.tag}
                  </span>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setIsPaused((p) => !p)}
                      aria-label={isPaused ? "Resume campus slideshow" : "Pause campus slideshow"}
                      className="w-7 h-7 rounded-full bg-[#07162c]/80 hover:bg-[#07162c] border border-white/25 text-white flex items-center justify-center transition-colors cursor-pointer"
                    >
                      {isPaused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
                    </button>
                    <button
                      type="button"
                      onClick={handlePrevSlide}
                      aria-label="Previous campus photo"
                      className="w-7 h-7 rounded-full bg-[#07162c]/80 hover:bg-[#07162c] border border-white/25 text-white flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={handleNextSlide}
                      aria-label="Next campus photo"
                      className="w-7 h-7 rounded-full bg-[#07162c]/80 hover:bg-[#07162c] border border-white/25 text-white flex items-center justify-center transition-colors cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Bottom Caption & Slide Indicators */}
                <div className="absolute bottom-3 inset-x-3 flex items-end justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-sm sm:text-base font-extrabold text-white truncate">
                      {currentSlide.title}
                    </h2>
                    <p className="text-[11px] sm:text-xs text-slate-200 truncate">
                      {currentSlide.caption}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0 pb-1">
                    {CAMPUS_SLIDES.map((slide, idx) => (
                      <button
                        key={slide.id}
                        type="button"
                        onClick={() => setActiveSlide(idx)}
                        aria-label={`Show slide ${idx + 1}: ${slide.title}`}
                        className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                          idx === activeSlide ? "w-5 bg-amber-400" : "w-1.5 bg-white/45 hover:bg-white/75"
                        }`}
                      />
                    ))}
                  </div>
                </div>

                {/* Animated Slide Progress Bar */}
                {autoPlayActive && (
                  <div className="absolute bottom-0 inset-x-0 h-0.5 bg-white/15">
                    <div
                      key={activeSlide}
                      className="h-full bg-gradient-to-r from-sky-400 to-amber-400 hero-slide-progress"
                    />
                  </div>
                )}
              </div>

              {/* Compact Portal Gateway Header with Real Student Portrait */}
              <div className="bg-slate-900/65 p-3 rounded-xl border border-white/10 flex items-center justify-between gap-3 hero-float-slow">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={studentPortraitImg}
                    alt="Verified student Amina Wanjiku portrait"
                    referrerPolicy="no-referrer"
                    className="w-10 h-10 rounded-full object-cover border-2 border-emerald-400/70 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-[11px] text-slate-300 flex items-center gap-1.5">
                      <GraduationCap className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                      <span>Digital Student Portal · Live Profile</span>
                    </div>
                    <div className="text-xs font-bold text-white truncate">
                      Amina Wanjiku (HCA/STU/2026/001)
                    </div>
                  </div>
                </div>
                <span className="text-emerald-300 text-xs font-semibold shrink-0">
                  Active
                </span>
              </div>

              {/* Portal Highlights */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                <div className="bg-slate-900/50 p-2.5 rounded-xl border border-slate-700/50 transition-transform duration-200 hover:-translate-y-0.5">
                  <div className="text-[10px] text-slate-300">Course Units</div>
                  <div className="font-bold text-white text-xs sm:text-sm mt-0.5">6 Registered</div>
                </div>
                <div className="bg-slate-900/50 p-2.5 rounded-xl border border-slate-700/50 transition-transform duration-200 hover:-translate-y-0.5">
                  <div className="text-[10px] text-slate-300">Trimester GPA</div>
                  <div className="font-bold text-amber-300 text-xs sm:text-sm mt-0.5">3.75 Distinction</div>
                </div>
                <div className="bg-slate-900/50 p-2.5 rounded-xl border border-slate-700/50 transition-transform duration-200 hover:-translate-y-0.5">
                  <div className="text-[10px] text-slate-300">Transcripts</div>
                  <div className="font-bold text-emerald-300 text-xs sm:text-sm mt-0.5">Instant PDF</div>
                </div>
                <div className="bg-slate-900/50 p-2.5 rounded-xl border border-slate-700/50 transition-transform duration-200 hover:-translate-y-0.5">
                  <div className="text-[10px] text-slate-300">M-Pesa STK</div>
                  <div className="font-bold text-sky-300 text-xs sm:text-sm mt-0.5">Direct Push</div>
                </div>
              </div>

              {/* Direct Portal Entrance Button */}
              <div className="flex flex-col sm:flex-row items-center gap-2.5">
                <button
                  type="button"
                  onClick={onOpenPortalModal}
                  className="w-full sm:flex-1 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-500 hover:to-blue-600 text-white font-bold py-3 px-4 rounded-xl text-xs transition-all duration-200 hover:-translate-y-0.5 shadow-md flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Enter Student Portal Dashboard</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate("portal-guide")}
                  className="text-[11px] font-semibold text-slate-200 hover:text-white underline underline-offset-2 whitespace-nowrap px-2 py-1.5 cursor-pointer"
                >
                  Portal Access Guide →
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Institutional Statistics Banner Strip */}
      <div className="relative z-10 bg-[#08182f]/95 border-t border-b border-blue-900/60 py-6 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
          <div className="transition-transform duration-200 hover:-translate-y-0.5">
            <div className="text-2xl sm:text-3xl font-extrabold text-white tabular-nums">4,850+</div>
            <div className="text-xs text-blue-200 mt-0.5">Enrolled Students</div>
          </div>
          <div className="transition-transform duration-200 hover:-translate-y-0.5">
            <div className="text-2xl sm:text-3xl font-extrabold text-amber-400 tabular-nums">98.4%</div>
            <div className="text-xs text-blue-200 mt-0.5">TVET Exam Pass Rate</div>
          </div>
          <div className="transition-transform duration-200 hover:-translate-y-0.5">
            <div className="text-2xl sm:text-3xl font-extrabold text-white tabular-nums">38+</div>
            <div className="text-xs text-blue-200 mt-0.5">Modern Computer Labs</div>
          </div>
          <div className="transition-transform duration-200 hover:-translate-y-0.5">
            <div className="text-2xl sm:text-3xl font-extrabold text-emerald-400 tabular-nums">100%</div>
            <div className="text-xs text-blue-200 mt-0.5">Attachment Placement</div>
          </div>
        </div>
      </div>
    </div>
  );
}

```


---

## `src/website/components/PortalAccessModal.tsx`

```tsx
import React, { useContext, useState } from "react";
import {
  X,
  Lock,
  GraduationCap,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  KeyRound,
  UserCheck,
  Building2,
  HelpCircle,
  ExternalLink,
  Sparkles,
} from "lucide-react";
import { AuthContext } from "../../auth/AuthProvider";
import { getUserDashboardPath } from "../../auth/auth-utils";

interface PortalAccessModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLaunchStudentDashboard: () => void;
  onSwitchToERP: (role: string) => void;
  onNavigateToApply: () => void;
}

export default function PortalAccessModal({
  isOpen,
  onClose,
  onLaunchStudentDashboard,
  onSwitchToERP,
  onNavigateToApply,
}: PortalAccessModalProps) {
  const authCtx = useContext(AuthContext);
  const [activeTab, setActiveTab] = useState<"signin" | "guide">("signin");
  const [regNumber, setRegNumber] = useState("");
  const [password, setPassword] = useState("");
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState("");

  if (!isOpen) return null;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regNumber.trim() || !password) {
      setLoginError("Please enter your Registration Number / Email and Password.");
      return;
    }

    setIsLoggingIn(true);
    setLoginError("");

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier: regNumber.trim(),
          password,
          rememberMe: false,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        setLoginError(json?.error || "Invalid email/registration number or password.");
        return;
      }

      const data = json.data as {
        mfaRequired?: boolean;
        destination?: string;
        user?: { primaryRole?: string };
      };

      if (data.mfaRequired) {
        onClose();
        onSwitchToERP("portal-login");
        return;
      }

      const refreshedUser = authCtx ? await authCtx.refreshSession() : null;
      const dest = refreshedUser ? getUserDashboardPath(refreshedUser) : data.destination;
      onClose();

      if (dest === "/portal/student") {
        onLaunchStudentDashboard();
      } else if (dest) {
        onSwitchToERP(dest);
      } else {
        onLaunchStudentDashboard();
      }
    } catch {
      setLoginError("Unable to reach authentication service. Please use the Unified Portal Login page.");
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleDemoLogin = () => {
    onLaunchStudentDashboard();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-xl w-full overflow-hidden flex flex-col max-h-[92vh]">
        {/* Modal Header */}
        <div className="bg-[#0f274a] text-white p-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-red-600 flex items-center justify-center text-white font-bold shadow-md">
              <GraduationCap className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-bold text-base text-white">HI-TECH College Student Portal</h3>
              <p className="text-xs text-blue-200">Integrated Digital Academic & Certification Platform</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-300 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Switcher */}
        <div className="flex border-b border-slate-200 bg-slate-50 text-xs font-semibold">
          <button
            onClick={() => setActiveTab("signin")}
            className={`flex-1 py-3 px-4 text-center border-b-2 transition flex items-center justify-center gap-2 ${
              activeTab === "signin"
                ? "border-[#153b70] text-[#153b70] bg-white font-bold"
                : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Student Sign-In</span>
          </button>
          <button
            onClick={() => setActiveTab("guide")}
            className={`flex-1 py-3 px-4 text-center border-b-2 transition flex items-center justify-center gap-2 ${
              activeTab === "guide"
                ? "border-[#153b70] text-[#153b70] bg-white font-bold"
                : "border-transparent text-slate-600 hover:text-slate-900"
            }`}
          >
            <HelpCircle className="w-3.5 h-3.5 text-amber-500" />
            <span>How Can Students Get Portal?</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-5">
          {activeTab === "signin" ? (
            <div className="space-y-4">
              {/* Notice Banner */}
              <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-xs text-blue-900 flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-blue-700 shrink-0 mt-0.5" />
                <div>
                  <strong>Official Student Authentication</strong>: Access your real-time academic records, registered units, exam transcripts, and M-Pesa fee receipts using your official registration number.
                </div>
              </div>

              {loginError && (
                <div className="p-2.5 bg-red-50 text-red-700 text-xs rounded-lg border border-red-200">
                  {loginError}
                </div>
              )}

              <form onSubmit={handleLogin} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Student Registration Number
                  </label>
                  <input
                    type="text"
                    value={regNumber}
                    onChange={(e) => setRegNumber(e.target.value)}
                    placeholder="e.g. HCA/STU/2026/001"
                    className="w-full text-xs font-mono px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 uppercase"
                    required
                  />
                  <span className="text-[10px] text-slate-500 mt-0.5 block">
                    Issued on your official admission letter (Format: HCA/STU/YYYY/SEQ)
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Password / Student PIN
                  </label>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter portal password"
                    className="w-full text-xs px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  />
                </div>

                <button
                  type="submit"
                  disabled={isLoggingIn}
                  className="w-full bg-[#153b70] hover:bg-[#0f274a] text-white py-2.5 rounded-lg text-xs font-bold transition flex items-center justify-center gap-2 shadow-sm disabled:opacity-50"
                >
                  {isLoggingIn ? (
                    <span>Authenticating Student Record...</span>
                  ) : (
                    <>
                      <span>Sign In to Student Portal</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              </form>

              {/* Instant 1-Click Demo Shortcut & Full Student / Unified Portal Sign In */}
              <div className="pt-2 border-t border-slate-200 space-y-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onSwitchToERP("student-login");
                    }}
                    className="w-full bg-[#1769AA] hover:bg-[#102D50] text-white py-2.5 px-3 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5"
                  >
                    <GraduationCap className="w-4 h-4 shrink-0" />
                    <span>Dedicated Student Login</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onSwitchToERP("portal-login");
                    }}
                    className="w-full bg-[#0f274a] hover:bg-[#1769AA] text-white py-2.5 px-3 rounded-lg text-xs font-bold transition flex items-center justify-center gap-1.5"
                  >
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>Unified / Staff Login</span>
                  </button>
                </div>
                <button
                  onClick={handleDemoLogin}
                  disabled={isLoggingIn}
                  className="w-full bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 py-2.5 px-3 rounded-lg text-xs font-bold transition flex items-center justify-between"
                >
                  <div className="text-left">
                    <div>Student Preview Mode: Amina Wanjiku</div>
                    <div className="text-[10px] font-mono text-emerald-700 font-normal">
                      Sample Record: HCA/STU/2026/001 • Diploma in Computer Science
                    </div>
                  </div>
                  <span className="bg-emerald-700 text-white text-[10px] px-2 py-1 rounded font-semibold">
                    Preview
                  </span>
                </button>
              </div>

              {/* Need Account / Alternative Portals */}
              <div className="pt-2 flex items-center justify-between text-xs text-slate-500">
                <button
                  onClick={() => {
                    onClose();
                    onNavigateToApply();
                  }}
                  className="text-blue-600 hover:underline font-semibold"
                >
                  Don't have a Reg No? Apply Online →
                </button>
                <button
                  onClick={() => setActiveTab("guide")}
                  className="text-slate-600 hover:underline"
                >
                  Read Student Access Guide
                </button>
              </div>
            </div>
          ) : (
            /* Guide Tab: Directly Answers "How can student get portal" */
            <div className="space-y-4 text-xs text-slate-700">
              <div className="bg-amber-50 border border-amber-200 p-3 rounded-lg text-amber-900 leading-relaxed">
                <strong>How a Student Gets Their Portal Access:</strong> Every student requires an official Registration Number generated by the College Admissions & Central Reg Engine. Follow these 4 simple steps:
              </div>

              <div className="space-y-3">
                <div className="flex items-start gap-3 p-3 bg-slate-50 rounded-lg border border-slate-200">
                  <div className="w-6 h-6 rounded-full bg-[#153b70] text-white flex items-center justify-center font-bold text-xs shrink-0">
                    1
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900 text-xs">Apply for Admission</h4>
                    <p className="text-slate-600 text-[11px] mt-0.5">
                      Submit your application through the college website or in person at the Admissions Office. Provide your KCSE Index Number or national ID and select your course.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 bg-slate-50 rounded-lg border border-slate-200">
                  <div className="w-6 h-6 rounded-full bg-[#153b70] text-white flex items-center justify-center font-bold text-xs shrink-0">
                    2
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900 text-xs">Automatic Reg Number Generation</h4>
                    <p className="text-slate-600 text-[11px] mt-0.5">
                      Upon approval by Admissions & Registrar, the system generates your unique institutional Registration Number in the format <strong className="text-blue-900">HCA/STU/YYYY/SEQ</strong> (e.g. <code>HCA/STU/2026/001</code>).
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 bg-slate-50 rounded-lg border border-slate-200">
                  <div className="w-6 h-6 rounded-full bg-[#153b70] text-white flex items-center justify-center font-bold text-xs shrink-0">
                    3
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900 text-xs">Receive Admission Letter & Default Credentials</h4>
                    <p className="text-slate-600 text-[11px] mt-0.5">
                      Your official Letter of Admission contains your Registration Number, official student email (<code>@student.hitech.ac.ke</code>), and a default security PIN sent via SMS.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3 p-3 bg-slate-50 rounded-lg border border-slate-200">
                  <div className="w-6 h-6 rounded-full bg-[#153b70] text-white flex items-center justify-center font-bold text-xs shrink-0">
                    4
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900 text-xs">Sign In & Access Full Campus Services</h4>
                    <p className="text-slate-600 text-[11px] mt-0.5">
                      Click the "Student Portal" button anywhere on the website, type your Reg No, and instantly access: course registration, timetables, M-Pesa fee payments, online CBT assessments, and digital library e-books.
                    </p>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-2 flex flex-col sm:flex-row items-center gap-2">
                <button
                  onClick={() => {
                    onClose();
                    onNavigateToApply();
                  }}
                  className="w-full sm:flex-1 bg-[#153b70] text-white py-2.5 rounded-lg text-xs font-bold hover:bg-[#0f274a] transition text-center"
                >
                  Apply Online Now (Get Reg No)
                </button>
                <button
                  onClick={handleDemoLogin}
                  className="w-full sm:flex-1 bg-emerald-600 text-white py-2.5 rounded-lg text-xs font-bold hover:bg-emerald-700 transition text-center"
                >
                  Launch Demo Student Portal
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer with Staff & Administration Links */}
        {/* Modal Footer with Staff & Administration Links */}
        <div className="bg-slate-50 px-6 py-4 border-t border-slate-200 flex flex-col gap-2.5 text-[11px] text-slate-600">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-[#092c60]">Quick Launch Institutional Role Dashboards:</span>
            <div className="flex items-center gap-3">
              <span className="text-[10px] text-slate-400">20 Portals Connected</span>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onSwitchToERP("activate-account");
                }}
                className="inline-flex items-center gap-1 text-emerald-700 hover:underline font-bold"
              >
                <KeyRound className="w-3 h-3" />
                <span>Activate Invited Account</span>
              </button>
            </div>
          </div>

          {/* Persona Direct Jumps */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onLaunchStudentDashboard();
              }}
              className="p-2 rounded-lg bg-white border border-slate-200 hover:border-blue-400 text-left transition shadow-2xs hover:bg-blue-50/50"
            >
              <strong className="block text-blue-900 font-bold">👩‍🎓 Student Portal</strong>
              <span className="text-[10px] text-slate-500 font-mono">Amina Wanjiku · HCA/STU</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onSwitchToERP("lecturer");
              }}
              className="p-2 rounded-lg bg-white border border-slate-200 hover:border-emerald-400 text-left transition shadow-2xs hover:bg-emerald-50/50"
            >
              <strong className="block text-emerald-900 font-bold">👨‍🏫 Lecturer Portal</strong>
              <span className="text-[10px] text-slate-500 font-mono">Dr. Peter Otieno · HCA/LECT</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onSwitchToERP("registrar");
              }}
              className="p-2 rounded-lg bg-white border border-slate-200 hover:border-purple-400 text-left transition shadow-2xs hover:bg-purple-50/50"
            >
              <strong className="block text-purple-900 font-bold">🏛️ Academic Registrar</strong>
              <span className="text-[10px] text-slate-500 font-mono">Dr. Chemweno · TRX Desk</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onSwitchToERP("finance");
              }}
              className="p-2 rounded-lg bg-white border border-slate-200 hover:border-teal-400 text-left transition shadow-2xs hover:bg-teal-50/50"
            >
              <strong className="block text-teal-900 font-bold">💳 Finance &amp; M-Pesa</strong>
              <span className="text-[10px] text-slate-500 font-mono">CPA Beatrice · Treasury</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onSwitchToERP("examination");
              }}
              className="p-2 rounded-lg bg-white border border-slate-200 hover:border-indigo-400 text-left transition shadow-2xs hover:bg-indigo-50/50"
            >
              <strong className="block text-indigo-900 font-bold">📝 Examinations &amp; CBT</strong>
              <span className="text-[10px] text-slate-500 font-mono">63 Formats &amp; Timed Runner</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onSwitchToERP("staff-users");
              }}
              className="p-2 rounded-lg bg-white border border-slate-200 hover:border-amber-400 text-left transition shadow-2xs hover:bg-amber-50/50"
            >
              <strong className="block text-amber-900 font-bold">🛡️ Staff User Admin</strong>
              <span className="text-[10px] text-slate-500 font-mono">Platform Accounts &amp; RBAC</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-200 text-[10px] font-semibold text-slate-600">
            <span className="text-slate-400">Other Portals:</span>
            {[
              { role: "staff", label: "Staff Portal (21 Roles)" },
              { role: "admissions", label: "Admissions" },
              { role: "library", label: "Library" },
              { role: "generator", label: "Reg Generator" },
              { role: "hostels", label: "Hostels" },
              { role: "hr", label: "HR Staff" },
              { role: "community", label: "SRC Elections" },
              { role: "engagement", label: "Notices & Careers" },
              { role: "quality-reports", label: "Quality Audit" },
              { role: "campus-services", label: "Credentials CRM" },
              { role: "chatbot-admin", label: "AI Service Desk" },
              { role: "ai-governance", label: "AI Governance" },
              { role: "ai-support", label: "AI Support" },
              { role: "catalogue", label: "Master Blueprint" },
            ].map((item) => (
              <button
                key={item.role}
                type="button"
                onClick={() => {
                  onClose();
                  onSwitchToERP(item.role);
                }}
                className={`px-2 py-0.5 rounded border transition ${
                  item.role === "staff"
                    ? "bg-[#153b70] text-white border-[#153b70] hover:bg-[#0f274a]"
                    : "bg-white hover:bg-blue-50 border-slate-200 hover:border-blue-300 text-slate-700"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
```


---

## `src/website/components/PublicVerifyEnquireModals.tsx`

```tsx
import React, { useCallback, useEffect, useState } from 'react';
import { QrCode, ShieldCheck, Send, X, CheckCircle2, AlertTriangle, Loader2 } from 'lucide-react';
import { campusServicesService } from '../../services/campusServicesService';
import { COLLEGE_INFO, COURSES_CATALOGUE } from '../../data/college';

interface PublicVerifyEnquireModalsProps {
  verifyModalOpen: boolean;
  onCloseVerify: () => void;
  enquireModalOpen: boolean;
  onCloseEnquire: () => void;
}

interface UnifiedVerificationResult {
  found: boolean;
  source: 'cloudsql' | 'registry';
  kind?: string;
  code: string;
  title?: string;
  maskedHolderName?: string;
  status?: string;
  detailLine?: string;
  metaLine?: string;
}

export default function PublicVerifyEnquireModals({
  verifyModalOpen,
  onCloseVerify,
  enquireModalOpen,
  onCloseEnquire,
}: PublicVerifyEnquireModalsProps) {
  const [verifyOpenInternal, setVerifyOpenInternal] = useState(false);
  const [enquireOpenInternal, setEnquireOpenInternal] = useState(false);

  const [codeInput, setCodeInput] = useState('HCA-SIG-9A41C7E2');
  const [verifying, setVerifying] = useState(false);
  const [verifyResult, setVerifyResult] = useState<UnifiedVerificationResult | null>(null);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [programme, setProgramme] = useState(COURSES_CATALOGUE[0].title);
  const [campus, setCampus] = useState(COLLEGE_INFO.campuses[0].name);
  const [intake, setIntake] = useState('January 2027 Intake');
  const [message, setMessage] = useState('');
  const [consent, setConsent] = useState(false);
  const [honeypot, setHoneypot] = useState('');
  const [enqFeedback, setEnqFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const runVerification = useCallback(async (rawCode: string) => {
    const clean = rawCode.trim();
    if (!clean) return;
    setVerifying(true);
    try {
      const res = await fetch(`/api/platform/verify/${encodeURIComponent(clean)}`);
      if (res.ok) {
        const json = await res.json();
        const data = json?.data;
        if (data?.verified) {
          const kindLabel =
            data.sourceType === 'DIGITAL_SIGNATURE'
              ? 'Signed Institutional Record'
              : data.sourceType === 'STUDENT_REGISTRATION'
              ? 'Privacy-Minimized Enrolment Verification'
              : 'Issued College Document';
          setVerifyResult({
            found: true,
            source: 'cloudsql',
            kind: kindLabel,
            code: data.code || clean,
            title: data.title || 'Verified Institutional Record',
            maskedHolderName: data.holderMasked || 'Verified Holder',
            status: data.status || 'VERIFIED',
            detailLine: data.reference ? `${kindLabel} · ${data.reference}` : kindLabel,
            metaLine: `Code: ${data.code || clean} · Issued: ${
              String(data.issuedAt || '').slice(0, 10) || 'Verified'
            } · Cloud SQL Registry`,
          });
          return;
        }
      }
    } catch {
      // Fallback cleanly to local credential registry below
    } finally {
      setVerifying(false);
    }

    const localMatch = campusServicesService.verifyPublicCredential(clean);
    if (localMatch.found) {
      setVerifyResult({
        found: true,
        source: 'registry',
        kind: localMatch.awardType || 'Credential',
        code: localMatch.verificationCode || clean,
        title: localMatch.programme,
        maskedHolderName: localMatch.maskedHolderName,
        status: localMatch.status,
        detailLine: `Award: ${localMatch.awardType} · Completed: ${localMatch.completionDate} · Issued: ${localMatch.issueDate}`,
        metaLine: `Code: ${localMatch.verificationCode} · Public Verification Count: ${localMatch.verificationCount}`,
      });
    } else {
      setVerifyResult({
        found: false,
        source: 'cloudsql',
        code: clean,
      });
    }
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const vCode = params.get('verify');
    if (vCode) {
      setCodeInput(vCode);
      setVerifyOpenInternal(true);
      void runVerification(vCode);
    }
    if (params.get('enquire') === '1') {
      setEnquireOpenInternal(true);
    }
  }, [runVerification]);

  const showVerify = verifyModalOpen || verifyOpenInternal;
  const showEnquire = enquireModalOpen || enquireOpenInternal;

  const closeVerify = () => {
    setVerifyOpenInternal(false);
    onCloseVerify();
  };

  const closeEnquire = () => {
    setEnquireOpenInternal(false);
    onCloseEnquire();
  };

  return (
    <>
      {/* PUBLIC CREDENTIAL VERIFICATION MODAL (/verify or /?verify=CODE) */}
      {showVerify && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden">
            <div className="px-5 py-4 bg-[#102D50] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <QrCode className="w-5 h-5 text-amber-400" />
                <div>
                  <h2 className="text-sm font-extrabold">
                    HI-TECH Public Credential &amp; Record Verification
                  </h2>
                  <p className="text-[11px] text-blue-200">
                    Privacy-minimized check · Cloud SQL Registry &amp; Signed Transcripts
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeVerify}
                className="p-1 rounded-lg hover:bg-white/10"
                aria-label="Close credential verification"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Enter Signature, Student Reg, or Credential Code..."
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value)}
                  className="flex-1 border border-slate-300 rounded-lg px-3 py-2 font-mono uppercase"
                />
                <button
                  type="button"
                  disabled={verifying}
                  onClick={() => void runVerification(codeInput)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1769AA] hover:bg-[#102D50] text-white font-extrabold disabled:opacity-60"
                >
                  {verifying ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                  <span>Verify</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                <span className="font-semibold">Sample codes:</span>
                {['HCA-SIG-9A41C7E2', 'HCA/STU/2026/001', 'HTC-2026-8419-Y7'].map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => {
                      setCodeInput(sample);
                      void runVerification(sample);
                    }}
                    className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[10px] font-bold text-[#102D50] hover:bg-blue-50"
                  >
                    {sample}
                  </button>
                ))}
              </div>

              {verifyResult && (
                <div
                  className={`p-4 rounded-xl border space-y-2 ${
                    verifyResult.found
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                      : 'bg-red-50 border-red-200 text-red-900'
                  }`}
                >
                  {verifyResult.found ? (
                    <>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-extrabold text-sm flex items-center gap-1.5">
                          <ShieldCheck className="w-4 h-4 text-emerald-700" />
                          <span>{verifyResult.maskedHolderName}</span>
                        </span>
                        <span className="px-2 py-0.5 rounded bg-emerald-700 text-white font-black text-[10px]">
                          {verifyResult.status}
                        </span>
                      </div>
                      <div className="font-bold">{verifyResult.title}</div>
                      {verifyResult.detailLine && (
                        <div className="text-[11px] text-emerald-800">{verifyResult.detailLine}</div>
                      )}
                      {verifyResult.metaLine && (
                        <div className="text-[11px] text-emerald-700 font-semibold">
                          {verifyResult.metaLine}
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="font-bold">
                      No matching verified signature, student registration, or credential found for
                      &ldquo;{verifyResult.code}&rdquo;.
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* PUBLIC ADMISSIONS CRM ENQUIRY MODAL (/?enquire=1) */}
      {showEnquire && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-lg w-full overflow-hidden">
            <div className="px-5 py-4 bg-[#1769AA] text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Send className="w-5 h-5 text-amber-400" />
                <div>
                  <h2 className="text-sm font-extrabold">Admissions Enquiry Desk (/?enquire=1)</h2>
                  <p className="text-[11px] text-blue-100">
                    Routes directly into the Admissions CRM Advisor Pipeline
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={closeEnquire}
                className="p-1 rounded-lg hover:bg-white/10"
                aria-label="Close admissions enquiry"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-3 text-xs">
              {enqFeedback && (
                <div
                  className={`p-3 rounded-xl border font-bold flex items-center gap-2 ${
                    enqFeedback.type === 'ok'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-red-50 border-red-200 text-red-900'
                  }`}
                >
                  {enqFeedback.type === 'ok' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
                  )}
                  <span>{enqFeedback.text}</span>
                </div>
              )}

              {/* Hidden Honeypot Anti-Spam Field */}
              <div className="hidden" aria-hidden="true">
                <input
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={honeypot}
                  onChange={(e) => setHoneypot(e.target.value)}
                />
              </div>

              <input
                type="text"
                placeholder="Your Full Name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="email"
                  placeholder="Email Address"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="border border-slate-300 rounded-lg px-3 py-2"
                />
                <input
                  type="tel"
                  placeholder="Phone (+2547...)"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="border border-slate-300 rounded-lg px-3 py-2"
                />
              </div>
              <select
                value={programme}
                onChange={(e) => setProgramme(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white"
              >
                {COURSES_CATALOGUE.map((c) => (
                  <option key={c.id} value={c.title}>
                    {c.title}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={campus}
                  onChange={(e) => setCampus(e.target.value)}
                  className="border border-slate-300 rounded-lg px-3 py-2 bg-white"
                >
                  {COLLEGE_INFO.campuses.map((c) => (
                    <option key={c.name} value={c.name}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <select
                  value={intake}
                  onChange={(e) => setIntake(e.target.value)}
                  className="border border-slate-300 rounded-lg px-3 py-2 bg-white"
                >
                  <option value="January 2027 Intake">January 2027 Intake</option>
                  <option value="May 2027 Intake">May 2027 Intake</option>
                  <option value="September 2027 Intake">September 2027 Intake</option>
                </select>
              </div>
              <textarea
                placeholder="Questions about entry requirements, study mode, or fees..."
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={3}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
              <label className="flex items-start gap-2 text-[11px] text-slate-600">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  className="mt-0.5 accent-[#1769AA]"
                />
                <span>
                  I consent to HI-TECH College contacting me regarding programme admissions under
                  the Kenya Data Protection Act, 2019.
                </span>
              </label>

              <button
                type="button"
                onClick={() => {
                  if (!fullName || !email || !phone) {
                    setEnqFeedback({ type: 'err', text: 'Enter name, email, and phone number.' });
                    return;
                  }
                  const res = campusServicesService.submitPublicEnquiry({
                    fullName,
                    email,
                    phone,
                    programmeInterest: programme,
                    preferredCampus: campus,
                    intake,
                    message: message || 'Requesting prospectus and intake guidance.',
                    consentGiven: consent,
                    honeypot,
                  });
                  if (res.ok) {
                    setEnqFeedback({
                      type: 'ok',
                      text: `Enquiry logged cleanly! Reference: ${res.reference}. Visible inside Campus Services -> Admissions CRM.`,
                    });
                    setFullName('');
                    setEmail('');
                    setPhone('');
                    setMessage('');
                  } else {
                    setEnqFeedback({ type: 'err', text: res.error || 'Failed to submit enquiry.' });
                  }
                }}
                className="w-full bg-[#B83232] hover:bg-[#992626] text-white py-2.5 rounded-xl font-extrabold"
              >
                Submit Admissions Enquiry
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
```


---

## `src/website/components/WebsiteFooter.tsx`

```tsx
import React, { useState, type FormEvent } from "react";
import {
  GraduationCap,
  BookOpen,
  BriefcaseBusiness,
  Cpu,
  Monitor,
  Building2,
  Headset,
  Award,
  MapPin,
  Phone,
  Mail,
  Clock,
  ChevronRight,
  ArrowRight,
  ArrowUp,
  Facebook,
  Linkedin,
  Youtube,
  Send,
  ShieldCheck,
  Newspaper,
  LockKeyhole,
  Settings,
} from "lucide-react";
import { COLLEGE_INFO } from "../../data/college";
import { websiteApi } from "../../modules/website/website-api";

export interface FooterNavTarget {
  page: string;
  slug?: string;
  categoryFilter?: string;
  levelFilter?: string;
  departmentFilter?: string;
}

interface WebsiteFooterProps {
  onNavigate: (page: string, options?: Omit<FooterNavTarget, "page">) => void;
  onOpenPortalModal: () => void;
  onSwitchToERP: (role: string) => void;
  onOpenCookieSettings?: () => void;
  onOpenVerifyModal?: () => void;
  onOpenEnquireModal?: () => void;
}

export default function WebsiteFooter({
  onNavigate,
  onOpenPortalModal,
  onSwitchToERP,
  onOpenCookieSettings,
  onOpenVerifyModal,
  onOpenEnquireModal,
}: WebsiteFooterProps) {
  const currentYear = new Date().getFullYear();
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );
  const [campusImageError, setCampusImageError] = useState(false);

  const quickLinks: { label: string; href: string; target: FooterNavTarget }[] = [
    { label: "Home", href: "/", target: { page: "home" } },
    { label: "About Us", href: "/about", target: { page: "about" } },
    { label: "Departments & Staff", href: "/departments", target: { page: "departments" } },
    { label: "Academics", href: "/academics", target: { page: "academics" } },
    { label: "Admissions", href: "/admissions", target: { page: "admissions" } },
    { label: "Campus", href: "/campus", target: { page: "campus" } },
    { label: "Student Life", href: "/student-life", target: { page: "student-life" } },
    { label: "Events & Registration", href: "/events", target: { page: "events" } },
    { label: "Graduation & Convocation", href: "/graduation", target: { page: "graduation" } },
    { label: "Digital Library", href: "/resources", target: { page: "resources" } },
    { label: "News & Bulletins", href: "/news", target: { page: "news" } },
    { label: "FAQs", href: "/admissions", target: { page: "admissions" } },
    { label: "Contact Us", href: "/contact", target: { page: "contact" } },
  ];

  const services: {
    label: string;
    href: string;
    icon: React.ComponentType<{ size?: number; className?: string }>;
    onClick: () => void;
  }[] = [
    {
      label: "ICT & Computing",
      href: "/departments/ict-computer-science",
      icon: Monitor,
      onClick: () => goTo({ page: "department-details", slug: "ict-computer-science" }),
    },
    {
      label: "AI & Machine Learning",
      href: "/departments/artificial-intelligence-data-science",
      icon: Cpu,
      onClick: () =>
        goTo({ page: "department-details", slug: "artificial-intelligence-data-science" }),
    },
    {
      label: "Business Management",
      href: "/departments/business-management",
      icon: BriefcaseBusiness,
      onClick: () => goTo({ page: "department-details", slug: "business-management" }),
    },
    {
      label: "Engineering & Technology",
      href: "/departments/engineering-technical-studies",
      icon: Building2,
      onClick: () =>
        goTo({ page: "department-details", slug: "engineering-technical-studies" }),
    },
    {
      label: "E-Learning Portal",
      href: "/portal/login",
      icon: BookOpen,
      onClick: () => onOpenPortalModal(),
    },
    {
      label: "Library Services",
      href: "/portal/library",
      icon: BookOpen,
      onClick: () => onSwitchToERP("library"),
    },
    {
      label: "Student Support",
      href: "/student-life",
      icon: Headset,
      onClick: () => {
        if (typeof window !== "undefined") {
          window.dispatchEvent(new CustomEvent("hitech:open-chat"));
        }
      },
    },
    {
      label: "Certifications (KNEC/KASNEB/TVET)",
      href: "/verify",
      icon: Award,
      onClick: () => (onOpenVerifyModal ? onOpenVerifyModal() : goTo({ page: "verify" })),
    },
  ];

  const socialLinks = [
    {
      label: "Facebook",
      href: COLLEGE_INFO.socialLinks.facebook,
      bgClass: "bg-[#1877f2]",
      icon: Facebook,
    },
    {
      label: "X (Twitter)",
      href: COLLEGE_INFO.socialLinks.twitter,
      bgClass: "bg-[#151515]",
      icon: null,
    },
    {
      label: "YouTube",
      href: COLLEGE_INFO.socialLinks.youtube,
      bgClass: "bg-[#e30620]",
      icon: Youtube,
    },
    {
      label: "LinkedIn",
      href: COLLEGE_INFO.socialLinks.linkedin,
      bgClass: "bg-[#0879ae]",
      icon: Linkedin,
    },
    {
      label: "Telegram",
      href: "https://t.me/hitechcollegeke",
      bgClass: "bg-[#229ed9]",
      icon: Send,
    },
  ];

  function goTo(target: FooterNavTarget) {
    const { page, slug, categoryFilter, levelFilter, departmentFilter } = target;
    onNavigate(page, { slug, categoryFilter, levelFilter, departmentFilter });
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  const handleSubscribe = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleaned = email.trim();
    if (!cleaned) {
      setFeedback({ type: "error", text: "Please enter your email address." });
      return;
    }

    try {
      setSubmitting(true);
      setFeedback(null);
      const res = await websiteApi.subscribeNewsletter(cleaned, "website-footer");
      setFeedback({ type: "success", text: res.message });
      if (!res.alreadySubscribed) {
        setEmail("");
      }
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Subscription failed. Please try again.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const scrollToTop = () => {
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  return (
    <footer className="relative bg-[#061b3d] text-white overflow-hidden">
      {/* Decorative Curved Cream / Red / Navy Top Wave */}
      <div className="relative w-full h-10 sm:h-12 bg-[#f5ebdd] overflow-hidden" aria-hidden="true">
        <svg
          viewBox="0 0 1440 56"
          preserveAspectRatio="none"
          className="block w-full h-full"
        >
          <path
            d="M0,18 C280,52 540,4 820,24 C1080,44 1260,6 1440,14 L1440,56 L0,56 Z"
            fill="#e30620"
          />
          <path
            d="M0,26 C290,56 560,12 830,30 C1090,48 1270,12 1440,22 L1440,56 L0,56 Z"
            fill="#061b3d"
          />
        </svg>
      </div>

      {/* Main 4-Column Footer Body */}
      <div className="max-w-[1510px] mx-auto px-5 sm:px-8 py-12 lg:py-14">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-12 gap-9 lg:gap-10 items-start">
          {/* Column 1: Brand, Institutional Overview, Stats & Social */}
          <section className="xl:col-span-4 space-y-6">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                goTo({ page: "home" });
              }}
              aria-label="HI-TECH College homepage"
              className="flex items-center gap-4 group"
            >
              <div className="w-[82px] min-w-[82px] h-[96px] rounded-[44%_44%_48%_48%] border-[3px] border-white bg-gradient-to-br from-[#173c6b] to-[#061b3d] text-[#ffc928] flex flex-col items-center justify-center gap-1 shadow-[0_0_0_3px_rgba(255,201,40,0.22)]">
                <GraduationCap size={42} strokeWidth={1.7} />
                <span className="text-[10px] font-black tracking-wide text-white bg-[#e30620] px-2 py-0.5 rounded-sm">
                  HI-TECH
                </span>
              </div>
              <div>
                <div className="text-2xl sm:text-[28px] font-black tracking-tight leading-none whitespace-nowrap">
                  HI-TECH <span className="text-[#e30620]">COLLEGE</span>
                </div>
                <p className="mt-2 text-xs italic text-[#c5d0e1]">
                  {COLLEGE_INFO.motto}
                </p>
              </div>
            </a>

            <p className="text-xs sm:text-[13px] leading-relaxed text-[#dce5f2] max-w-md">
              {COLLEGE_INFO.tagline}. Providing government-accredited diploma and certificate
              programmes in Computing, Artificial Intelligence, Business Management, and
              Engineering with high-fidelity digital campus infrastructure.
            </p>

            {/* Institutional Statistics Box */}
            <div className="grid grid-cols-3 border border-white/25 rounded-2xl py-3.5 px-2 bg-white/[0.035] divide-x divide-white/30 tabular-nums">
              <div className="flex flex-col items-center justify-center text-center px-2 gap-1">
                <GraduationCap className="w-6 h-6 text-[#ffc928]" />
                <strong className="text-lg sm:text-xl font-black text-white">
                  {COLLEGE_INFO.stats.studentsEnrolled.toLocaleString()}+
                </strong>
                <span className="text-[11px] text-[#c5d0e1]">Enrolled Students</span>
              </div>

              <div className="flex flex-col items-center justify-center text-center px-2 gap-1">
                <Award className="w-6 h-6 text-[#ffc928]" />
                <strong className="text-lg sm:text-xl font-black text-white">
                  {COLLEGE_INFO.stats.knecCdaccPassRate}%
                </strong>
                <span className="text-[11px] text-[#c5d0e1]">Success Rate</span>
              </div>

              <div className="flex flex-col items-center justify-center text-center px-2 gap-1">
                <BookOpen className="w-6 h-6 text-[#ffc928]" />
                <strong className="text-lg sm:text-xl font-black text-white">
                  {COLLEGE_INFO.stats.academicProgrammes}+
                </strong>
                <span className="text-[11px] text-[#c5d0e1]">Programmes</span>
              </div>
            </div>

            {/* Social Media */}
            <div className="flex flex-wrap items-center gap-4 pt-1">
              <strong className="text-sm font-bold text-white">Follow Us:</strong>
              <div className="flex flex-wrap items-center gap-2.5">
                {socialLinks.map(({ label, href, bgClass, icon: Icon }) => (
                  <a
                    key={label}
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={label}
                    className={`w-10 h-10 rounded-full ${bgClass} text-white flex items-center justify-center transition-transform hover:-translate-y-1 shadow-sm`}
                  >
                    {Icon ? (
                      <Icon size={18} />
                    ) : (
                      <span className="text-sm font-black leading-none">X</span>
                    )}
                  </a>
                ))}
              </div>
            </div>
          </section>

          {/* Column 2: Quick Links */}
          <section className="xl:col-span-2">
            <h3 className="min-h-[46px] border-b border-white/25 border-l-4 border-l-[#e30620] pl-3.5 pb-2.5 mb-5 flex items-center gap-2.5 text-lg font-extrabold">
              <GraduationCap className="w-5 h-5 text-white shrink-0" />
              <span>Quick Links</span>
            </h3>

            <ul className="grid grid-cols-2 md:grid-cols-1 gap-x-4 gap-y-2.5">
              {quickLinks.map((link) => (
                <li key={link.label}>
                  <a
                    href={link.href}
                    onClick={(e) => {
                      e.preventDefault();
                      goTo(link.target);
                    }}
                    className="group flex items-center gap-2 text-xs sm:text-[13px] text-[#e1e9f4] hover:text-[#ffc928] transition-all"
                  >
                    <ChevronRight
                      size={15}
                      className="text-[#ffc928] shrink-0 transition-transform group-hover:translate-x-1"
                    />
                    <span>{link.label}</span>
                  </a>
                </li>
              ))}
            </ul>
          </section>

          {/* Column 3: Our Services */}
          <section className="xl:col-span-2">
            <h3 className="min-h-[46px] border-b border-white/25 border-l-4 border-l-[#e30620] pl-3.5 pb-2.5 mb-5 flex items-center gap-2.5 text-lg font-extrabold">
              <Settings className="w-5 h-5 text-white shrink-0" />
              <span>Our Services</span>
            </h3>

            <ul className="space-y-3.5">
              {services.map(({ label, href, icon: Icon, onClick }) => (
                <li key={label}>
                  <a
                    href={href}
                    onClick={(e) => {
                      e.preventDefault();
                      onClick();
                    }}
                    className="flex items-center gap-3 text-xs sm:text-[13px] leading-snug text-[#e1e9f4] hover:text-[#ffc928] transition-colors"
                  >
                    <Icon size={19} className="text-[#ffc928] shrink-0" />
                    <span>{label}</span>
                  </a>
                </li>
              ))}
            </ul>
          </section>

          {/* Column 4: Contact Us, Campus Card & Newsletter */}
          <section className="xl:col-span-4 space-y-6">
            <h3 className="min-h-[46px] border-b border-white/25 border-l-4 border-l-[#e30620] pl-3.5 pb-2.5 flex items-center gap-2.5 text-lg font-extrabold">
              <Phone className="w-5 h-5 text-white shrink-0" />
              <span>Contact Us</span>
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-12 gap-5 items-start">
              {/* Contact Information */}
              <div className="xl:col-span-6 space-y-3.5">
                <div className="flex items-start gap-3">
                  <span className="w-8 h-8 min-w-[32px] rounded-full bg-[#e30620] flex items-center justify-center text-white">
                    <MapPin size={15} />
                  </span>
                  <p className="text-xs leading-relaxed text-[#e1e9f4]">
                    <strong className="text-white block">{COLLEGE_INFO.shortName}</strong>
                    {COLLEGE_INFO.headquarters.address},
                    <br />
                    {COLLEGE_INFO.headquarters.postalCode}, {COLLEGE_INFO.headquarters.city}
                  </p>
                </div>

                <div className="flex items-start gap-3">
                  <span className="w-8 h-8 min-w-[32px] rounded-full bg-[#e30620] flex items-center justify-center text-white">
                    <Phone size={15} />
                  </span>
                  <p className="text-xs leading-relaxed text-[#e1e9f4] tabular-nums">
                    <a
                      href={`tel:${COLLEGE_INFO.contacts.mainPhone.replace(/\s+/g, "")}`}
                      className="hover:text-[#ffc928] transition-colors block"
                    >
                      {COLLEGE_INFO.contacts.mainPhone}
                    </a>
                    <a
                      href={`tel:${COLLEGE_INFO.contacts.admissionsPhone.replace(/\s+/g, "")}`}
                      className="hover:text-[#ffc928] transition-colors block"
                    >
                      {COLLEGE_INFO.contacts.admissionsPhone}
                    </a>
                  </p>
                </div>

                <div className="flex items-start gap-3">
                  <span className="w-8 h-8 min-w-[32px] rounded-full bg-[#e30620] flex items-center justify-center text-white">
                    <Mail size={15} />
                  </span>
                  <p className="text-xs leading-relaxed text-[#e1e9f4]">
                    <a
                      href={`mailto:${COLLEGE_INFO.contacts.email}`}
                      className="hover:text-[#ffc928] transition-colors break-all"
                    >
                      {COLLEGE_INFO.contacts.email}
                    </a>
                  </p>
                </div>

                <div className="flex items-start gap-3">
                  <span className="w-8 h-8 min-w-[32px] rounded-full bg-[#e30620] flex items-center justify-center text-white">
                    <Clock size={15} />
                  </span>
                  <p className="text-xs leading-relaxed text-[#e1e9f4]">
                    Mon - Fri: 7:30 AM - 6:00 PM
                    <br />
                    Sat: 8:00 AM - 2:00 PM
                  </p>
                </div>
              </div>

              {/* Campus Preview Card */}
              <div className="xl:col-span-6">
                <a
                  href="/campus"
                  onClick={(e) => {
                    e.preventDefault();
                    goTo({ page: "campus" });
                  }}
                  aria-label="Explore our campus"
                  className="group relative block h-44 rounded-2xl overflow-hidden border border-white/30 bg-[#173c6b] shadow-md"
                >
                  {!campusImageError ? (
                    <img
                      src="/src/assets/images/hitech_innovation_campus_1794981896251.jpg"
                      alt="HI-TECH College campus and students"
                      referrerPolicy="no-referrer"
                      loading="lazy"
                      onError={() => setCampusImageError(true)}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-[#173c6b] via-[#102d50] to-[#061b3d] flex items-center justify-center text-[#ffc928]">
                      <Building2 size={44} />
                    </div>
                  )}
                  <div className="absolute inset-x-0 bottom-0 flex items-center gap-2 px-3.5 py-3 bg-gradient-to-t from-black/90 via-black/55 to-transparent text-xs font-bold text-white">
                    <Building2 size={16} className="text-[#ffc928] shrink-0" />
                    <span>Explore Our Campus</span>
                    <ArrowRight
                      size={16}
                      className="ml-auto transition-transform group-hover:translate-x-1"
                    />
                  </div>
                </a>
              </div>
            </div>

            {/* Newsletter Box */}
            <div className="border-l-2 border-white/25 pl-4 pt-1">
              <div className="flex items-center gap-3 mb-3">
                <Newspaper size={24} className="text-[#ffc928] shrink-0" />
                <div>
                  <h4 className="text-sm sm:text-base font-extrabold text-white">
                    Subscribe to Our Newsletter
                  </h4>
                  <p className="text-xs text-[#c5d0e1]">
                    Get the latest updates and academic news.
                  </p>
                </div>
              </div>

              <form onSubmit={handleSubscribe} className="flex flex-col sm:flex-row gap-2.5">
                <label htmlFor="ht-newsletter-email" className="sr-only">
                  Email address
                </label>
                <input
                  id="ht-newsletter-email"
                  type="email"
                  required
                  value={email}
                  disabled={submitting}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email address"
                  className="flex-1 min-w-0 h-11 px-3.5 rounded-lg border border-[#c9d4e4] bg-white text-[#15233b] text-xs font-medium placeholder:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ffc928]"
                />
                <button
                  type="submit"
                  disabled={submitting}
                  className="h-11 px-5 rounded-lg bg-[#e30620] hover:bg-[#b80019] disabled:opacity-65 text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 whitespace-nowrap shrink-0 transition-all hover:-translate-y-0.5 cursor-pointer"
                >
                  <span>{submitting ? "Sending..." : "Subscribe"}</span>
                  <ArrowRight size={16} />
                </button>
              </form>

              {feedback && (
                <p
                  role="status"
                  className={`mt-2 text-xs font-medium ${
                    feedback.type === "error" ? "text-red-300" : "text-[#ffc928]"
                  }`}
                >
                  {feedback.text}
                </p>
              )}
            </div>
          </section>
        </div>
      </div>

      {/* Student & Staff Portals Strip */}
      <div className="border-t border-white/15 bg-[#08162a] px-5 sm:px-8 py-5">
        <div className="max-w-[1510px] mx-auto flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-black tracking-wide text-[#ffc928] uppercase">
              <LockKeyhole size={14} />
              <span>Student &amp; Staff Portals</span>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onOpenPortalModal}
                className="inline-flex items-center justify-between gap-4 min-w-[200px] px-4 py-2.5 rounded-lg bg-[#e30620] hover:bg-[#b80019] text-white text-xs font-bold transition-colors cursor-pointer"
              >
                <span>Student Portal Login</span>
                <ArrowRight size={15} />
              </button>
              <button
                type="button"
                onClick={() => goTo({ page: "portal-guide" })}
                className="inline-flex items-center justify-between gap-4 min-w-[200px] px-4 py-2.5 rounded-lg bg-[#102b52] hover:bg-[#193d70] border border-[#28518d] hover:border-[#ffc928] text-white text-xs font-bold transition-colors cursor-pointer"
              >
                <span>How to Access Portal Guide</span>
                <ArrowRight size={15} />
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#c5d0e1]">
            <button
              type="button"
              onClick={() => onSwitchToERP("staff")}
              className="hover:text-[#ffc928] transition-colors font-semibold cursor-pointer"
            >
              Staff Portal Login
            </button>
            <button
              type="button"
              onClick={() => onSwitchToERP("activate-account")}
              className="hover:text-[#ffc928] transition-colors cursor-pointer"
            >
              Activate Invited Account
            </button>
            <button
              type="button"
              onClick={() => onSwitchToERP("manual-registration")}
              className="hover:text-[#ffc928] transition-colors cursor-pointer"
            >
              Manual User Registration Desk
            </button>
            <button
              type="button"
              onClick={() => onSwitchToERP("catalogue")}
              className="text-amber-300 hover:text-white transition-colors font-semibold cursor-pointer"
            >
              Master Blueprint (84 Modules)
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Legal & Verified Accreditations Bar */}
      <div className="border-t-[3px] border-[#ffc928] bg-[#061323] px-5 sm:px-8 py-5">
        <div className="max-w-[1510px] mx-auto flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <p className="text-[11px] leading-relaxed text-[#c5d0e1]">
            © {currentYear} {COLLEGE_INFO.name}. All Rights Reserved.
            <br />
            Reg No: {COLLEGE_INFO.registrationNumber} · KNEC Exam Centre 2040182.
          </p>

          <nav
            aria-label="Legal and verification links"
            className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-[#c5d0e1]"
          >
            <button
              type="button"
              onClick={() => (onOpenVerifyModal ? onOpenVerifyModal() : goTo({ page: "verify" }))}
              className="text-amber-300 hover:text-white font-semibold transition-colors cursor-pointer"
            >
              Verify Certificate
            </button>
            <span aria-hidden="true" className="text-white/30">|</span>
            <button
              type="button"
              onClick={() => goTo({ page: "fees" })}
              className="hover:text-[#ffc928] transition-colors cursor-pointer"
            >
              Fees Structure
            </button>
            <span aria-hidden="true" className="text-white/30">|</span>
            <button
              type="button"
              onClick={() => onOpenEnquireModal?.()}
              className="hover:text-[#ffc928] transition-colors cursor-pointer"
            >
              Admissions Enquiry
            </button>
            <span aria-hidden="true" className="text-white/30">|</span>
            <button
              type="button"
              onClick={() => goTo({ page: "privacy-policy" })}
              className="hover:text-[#ffc928] transition-colors cursor-pointer"
            >
              Privacy Policy
            </button>
            <span aria-hidden="true" className="text-white/30">|</span>
            <button
              type="button"
              onClick={() => goTo({ page: "terms" })}
              className="hover:text-[#ffc928] transition-colors cursor-pointer"
            >
              Terms &amp; Conditions
            </button>
            <span aria-hidden="true" className="text-white/30">|</span>
            <button
              type="button"
              onClick={() => goTo({ page: "cookie-policy" })}
              className="hover:text-[#ffc928] transition-colors cursor-pointer"
            >
              Cookie Policy
            </button>
            <span aria-hidden="true" className="text-white/30">|</span>
            <button
              type="button"
              onClick={() => goTo({ page: "accessibility" })}
              className="hover:text-[#ffc928] transition-colors cursor-pointer"
            >
              Accessibility
            </button>
            <span aria-hidden="true" className="text-white/30">|</span>
            <button
              type="button"
              onClick={() => goTo({ page: "sitemap" })}
              className="hover:text-[#ffc928] transition-colors cursor-pointer"
            >
              Sitemap
            </button>
            <span aria-hidden="true" className="text-white/30">|</span>
            <button
              type="button"
              onClick={() => onOpenCookieSettings?.()}
              className="hover:text-[#ffc928] transition-colors cursor-pointer"
            >
              Cookie Settings
            </button>
          </nav>

          {/* Verified Kenyan Accreditation Credentials + Back to Top */}
          <div className="flex flex-wrap items-center gap-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-6 h-6 text-[#ffc928] shrink-0" />
              <span className="flex flex-col text-[10px] leading-tight text-[#c5d0e1]">
                <strong className="text-xs text-white font-bold">TVETA</strong>
                Approved
              </span>
            </div>

            <div className="flex items-center gap-2">
              <Award className="w-6 h-6 text-[#ffc928] shrink-0" />
              <span className="flex flex-col text-[10px] leading-tight text-[#c5d0e1]">
                <strong className="text-xs text-white font-bold">KNEC</strong>
                Registered
              </span>
            </div>

            <div className="flex items-center gap-2">
              <ShieldCheck className="w-6 h-6 text-[#ffc928] shrink-0" />
              <span className="flex flex-col text-[10px] leading-tight text-[#c5d0e1]">
                <strong className="text-xs text-white font-bold">CDACC / KASNEB</strong>
                Accredited Centre
              </span>
            </div>

            <button
              type="button"
              onClick={scrollToTop}
              aria-label="Back to top"
              title="Back to top"
              className="ml-1 w-10 h-10 rounded-full border border-white/40 bg-[#173c6b] hover:bg-[#e30620] text-white flex items-center justify-center transition-all hover:-translate-y-0.5 cursor-pointer"
            >
              <ArrowUp size={18} />
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
```


---

## `src/website/components/WebsiteHeader.tsx`

```tsx
import React, { useState } from "react";
import {
  GraduationCap,
  Phone,
  Mail,
  Menu,
  X,
  ChevronDown,
  ShieldCheck,
  UserCheck,
  Building2,
  Lock,
  Sparkles,
  BookOpen,
  ArrowRight,
  HelpCircle,
  FileCheck2,
  Headphones,
  BedDouble,
  Briefcase,
  Vote,
  Bell,
  BarChart3,
  LifeBuoy,
  QrCode,
  CreditCard,
  KeyRound,
  Users,
  UserPlus,
} from "lucide-react";
import { COLLEGE_INFO } from "../../data/college";
import { usePortalShellContext } from "../../context/PortalShellContext";

export interface WebsiteHeaderNavTarget {
  page: string;
  slug?: string;
  categoryFilter?: string;
  levelFilter?: string;
  departmentFilter?: string;
  dateFilter?: string;
  modeFilter?: string;
  action?: "chat" | "portal" | "apply";
}

interface DropdownChild {
  label: string;
  href: string;
  isSectionHeader?: boolean;
  target: WebsiteHeaderNavTarget;
}

interface NavItem {
  id: string;
  label: string;
  href: string;
  matchPages: string[];
  target: WebsiteHeaderNavTarget;
  children?: DropdownChild[];
}

interface WebsiteHeaderProps {
  currentPage: string;
  onNavigate: (page: string, options?: Omit<WebsiteHeaderNavTarget, "page" | "action">) => void;
  onOpenPortalModal: () => void;
  onSwitchToERP: (role: string) => void;
}

const NAVIGATION_ITEMS: NavItem[] = [
  {
    id: "home",
    label: "Home",
    href: "/",
    matchPages: ["home"],
    target: { page: "home" },
  },
  {
    id: "about",
    label: "About Us",
    href: "/about",
    matchPages: ["about"],
    target: { page: "about" },
    children: [
      { label: "About the College", href: "/about", target: { page: "about" } },
      { label: "Vision, Mission & Values", href: "/about", target: { page: "about" } },
      {
        label: "Leadership & Governance",
        href: "/our-staff",
        target: { page: "our-staff", categoryFilter: "College leadership" },
      },
      { label: "TVETA Accreditation", href: "/about", target: { page: "about" } },
    ],
  },
  {
    id: "departments-staff",
    label: "Departments & Staff",
    href: "/departments",
    matchPages: ["departments", "department-details", "our-staff", "staff-details"],
    target: { page: "departments" },
    children: [
      {
        label: "Academic Departments",
        href: "/departments",
        isSectionHeader: true,
        target: { page: "departments" },
      },
      {
        label: "ICT & Computing",
        href: "/departments/ict-computer-science",
        target: { page: "department-details", slug: "ict-computer-science" },
      },
      {
        label: "Artificial Intelligence",
        href: "/departments/artificial-intelligence-data-science",
        target: { page: "department-details", slug: "artificial-intelligence-data-science" },
      },
      {
        label: "Business Studies",
        href: "/departments/business-management",
        target: { page: "department-details", slug: "business-management" },
      },
      {
        label: "Engineering & Technology",
        href: "/departments/engineering-technical-studies",
        target: { page: "department-details", slug: "engineering-technical-studies" },
      },
      {
        label: "Professional Studies",
        href: "/departments/professional-certification",
        target: { page: "department-details", slug: "professional-certification" },
      },
      {
        label: "Our Staff",
        href: "/our-staff",
        isSectionHeader: true,
        target: { page: "our-staff", categoryFilter: "ALL" },
      },
      {
        label: "College Management",
        href: "/our-staff",
        target: { page: "our-staff", categoryFilter: "College leadership" },
      },
      {
        label: "Academic Staff",
        href: "/our-staff",
        target: { page: "our-staff", categoryFilter: "Lecturers and trainers" },
      },
      {
        label: "Administrative Staff",
        href: "/our-staff",
        target: { page: "our-staff", categoryFilter: "Finance and administration" },
      },
      {
        label: "Heads of Departments",
        href: "/our-staff",
        target: { page: "our-staff", categoryFilter: "Heads of Departments" },
      },
      {
        label: "Full Staff Directory",
        href: "/our-staff",
        target: { page: "our-staff", categoryFilter: "ALL" },
      },
    ],
  },
  {
    id: "academics",
    label: "Academics",
    href: "/academics",
    matchPages: ["academics", "course-details", "resources"],
    target: { page: "academics", levelFilter: "ALL" },
    children: [
      {
        label: "All Programmes",
        href: "/academics",
        target: { page: "academics", levelFilter: "ALL" },
      },
      {
        label: "Diploma Courses",
        href: "/academics",
        target: { page: "academics", levelFilter: "Diploma" },
      },
      {
        label: "Certificate Courses",
        href: "/academics",
        target: { page: "academics", levelFilter: "Certificate" },
      },
      {
        label: "Short Courses",
        href: "/academics",
        target: { page: "academics", levelFilter: "Short Course" },
      },
      {
        label: "Prospectus & Examination Bodies",
        href: "/resources",
        target: { page: "resources" },
      },
    ],
  },
  {
    id: "admissions",
    label: "Admissions",
    href: "/admissions",
    matchPages: ["admissions", "apply", "fees", "portal-guide"],
    target: { page: "admissions" },
    children: [
      { label: "How to Apply", href: "/admissions", target: { page: "admissions" } },
      { label: "Entry Requirements", href: "/admissions", target: { page: "admissions" } },
      { label: "Fees Structure", href: "/fees", target: { page: "fees" } },
      { label: "Online Application", href: "/apply", target: { page: "apply" } },
      { label: "Portal Access Guide", href: "/portal-guide", target: { page: "portal-guide" } },
    ],
  },
  {
    id: "campus",
    label: "Campus",
    href: "/campus",
    matchPages: ["campus", "verify"],
    target: { page: "campus" },
    children: [
      { label: "Our Campus", href: "/campus", target: { page: "campus" } },
      { label: "Campus Facilities & Labs", href: "/campus", target: { page: "campus" } },
      { label: "Verify Certificate", href: "/verify", target: { page: "verify" } },
      { label: "Campuses & Directions", href: "/contact", target: { page: "contact" } },
    ],
  },
  {
    id: "student-life",
    label: "Student Life",
    href: "/student-life",
    matchPages: ["student-life", "campus-life"],
    target: { page: "student-life" },
    children: [
      { label: "Clubs & Societies", href: "/student-life", target: { page: "student-life" } },
      { label: "Student Hostels & Welfare", href: "/student-life", target: { page: "student-life" } },
      {
        label: "Student Support (Dr.IT)",
        href: "/student-life",
        target: { page: "student-life", action: "chat" },
      },
    ],
  },
  {
    id: "news-events",
    label: "News & Events",
    href: "/events",
    matchPages: [
      "news",
      "events",
      "events-calendar",
      "events-verify-ticket",
      "event-details",
      "event-register",
      "event-confirmation",
      "graduation",
    ],
    target: { page: "events" },
    children: [
      { label: "Latest News & Bulletins", href: "/news", target: { page: "news" } },
      { label: "All College Events", href: "/events", target: { page: "events", dateFilter: "ALL" } },
      { label: "Graduation & Convocation", href: "/graduation", target: { page: "graduation" } },
      { label: "Monthly Events Calendar", href: "/events/calendar", target: { page: "events-calendar" } },
      { label: "Happening Today", href: "/events", target: { page: "events", dateFilter: "TODAY" } },
      { label: "Upcoming Summits & Expos", href: "/events", target: { page: "events", dateFilter: "UPCOMING" } },
      { label: "Workshops & Training", href: "/events", target: { page: "events", categoryFilter: "Workshop & Training" } },
      { label: "Online Webinars", href: "/events", target: { page: "events", modeFilter: "ONLINE" } },
      { label: "Verify Ticket / Certificate", href: "/events/verify-ticket", target: { page: "events-verify-ticket" } },
      { label: "Academic Circulars", href: "/resources", target: { page: "resources" } },
    ],
  },
  {
    id: "contact",
    label: "Contact Us",
    href: "/contact",
    matchPages: ["contact"],
    target: { page: "contact" },
  },
];

export default function WebsiteHeader({
  currentPage,
  onNavigate,
  onOpenPortalModal,
  onSwitchToERP,
}: WebsiteHeaderProps) {
  const ctx = usePortalShellContext();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [expandedMenu, setExpandedMenu] = useState<string | null>(null);
  const [portalDropdownOpen, setPortalDropdownOpen] = useState(false);

  const isNavItemActive = (item: NavItem) => item.matchPages.includes(currentPage);

  const closeMenus = () => {
    setMobileMenuOpen(false);
    setExpandedMenu(null);
  };

  const navigateTarget = (target: WebsiteHeaderNavTarget, event?: React.MouseEvent) => {
    if (event) {
      event.preventDefault();
    }
    closeMenus();
    if (target.action === "chat") {
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("hitech:open-chat"));
      }
      return;
    }
    if (target.action === "portal") {
      onOpenPortalModal();
      return;
    }
    const { page, slug, categoryFilter, levelFilter, departmentFilter, dateFilter, modeFilter } =
      target;
    onNavigate(page, {
      slug,
      categoryFilter,
      levelFilter,
      departmentFilter,
      dateFilter,
      modeFilter,
    });
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const toggleSubmenu = (id: string) => {
    setExpandedMenu((prev) => (prev === id ? null : id));
  };

  return (
    <header className="sticky top-0 z-40 w-full bg-white border-b-4 border-[#193968] shadow-[0_2px_12px_rgba(10,32,65,0.07)]">
      {/* Top Institutional Utility Bar */}
      <div className="bg-[#0f274a] text-white text-xs py-2 px-4 sm:px-6 border-b border-blue-900/40">
        <div className="max-w-[1510px] mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-4 sm:gap-6 text-slate-300">
            <a
              href={`tel:${COLLEGE_INFO.contacts.admissionsPhone.replace(/\s+/g, "")}`}
              className="flex items-center gap-1.5 hover:text-white transition"
            >
              <Phone className="w-3.5 h-3.5 text-red-400" />
              <span className="tabular-nums">{COLLEGE_INFO.contacts.admissionsPhone}</span>
            </a>
            <a
              href={`mailto:${COLLEGE_INFO.contacts.email}`}
              className="hidden md:flex items-center gap-1.5 hover:text-white transition"
            >
              <Mail className="w-3.5 h-3.5 text-red-400" />
              <span>{COLLEGE_INFO.contacts.email}</span>
            </a>
            <div className="hidden lg:flex items-center gap-1.5 text-blue-200 font-medium">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>TVETA Accredited: {COLLEGE_INFO.registrationNumber}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <button
              type="button"
              onClick={() => onSwitchToERP("catalogue")}
              className="inline-flex items-center gap-1.5 bg-amber-400 hover:bg-amber-300 text-[#092c60] px-2.5 py-1 rounded font-black text-xs transition shadow-sm"
              title="View Complete 84 Modules, Feature Register & Export Official PDF Document"
            >
              <FileCheck2 className="w-3.5 h-3.5" />
              <span>Master Blueprint (PDF)</span>
            </button>

            <button
              type="button"
              onClick={() => navigateTarget({ page: "portal-guide" })}
              className="hidden md:inline-flex items-center gap-1 text-blue-200 hover:text-white hover:underline transition"
            >
              <HelpCircle className="w-3.5 h-3.5 text-amber-300" />
              <span>Portal Guide</span>
            </button>

            <button
              type="button"
              onClick={onOpenPortalModal}
              className="inline-flex items-center gap-1.5 bg-[#d92332] hover:bg-[#b81d2a] text-white px-3 py-1 rounded font-semibold text-xs transition shadow-sm"
              title="Click to sign in or learn how to access your student portal"
            >
              <Lock className="w-3 h-3" />
              <span>Student Portal</span>
            </button>

            <div className="relative">
              <button
                type="button"
                aria-expanded={portalDropdownOpen}
                onClick={() => setPortalDropdownOpen(!portalDropdownOpen)}
                className="inline-flex items-center gap-1.5 bg-white/10 hover:bg-white/20 text-white px-2.5 py-1 rounded text-xs font-semibold transition"
              >
                <span>Staff &amp; ERP (20)</span>
                <ChevronDown className="w-3 h-3 text-slate-300" />
              </button>

              {portalDropdownOpen && (
                <div
                  className="absolute right-0 mt-1.5 w-72 max-h-[80vh] overflow-y-auto bg-white text-slate-800 rounded-xl shadow-2xl border border-slate-200 py-2 z-50 text-xs font-medium"
                  onMouseLeave={() => setPortalDropdownOpen(false)}
                >
                  <div className="px-3 py-1.5 text-[10px] uppercase font-black text-[#092c60] tracking-wider border-b border-slate-100 flex items-center justify-between">
                    <span>HI-TECH ERP Portals</span>
                    <span className="bg-blue-100 text-[#092c60] px-1.5 py-0.5 rounded text-[9px] font-black">20 Workspaces</span>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      onSwitchToERP("staff");
                      setPortalDropdownOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-blue-50 flex items-center gap-2.5 text-[#0f274a] font-bold border-b border-slate-100 bg-blue-50/40"
                  >
                    <Briefcase className="w-4 h-4 text-[#0875e8]" />
                    <div>
                      <div>Staff Portal (All 21 Roles)</div>
                      <div className="text-[10px] text-slate-500 font-normal">
                        Admin, Principal, Registrar, HR, Finance &amp; Ops
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSwitchToERP("manual-registration");
                      setPortalDropdownOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-blue-50 flex items-center gap-2.5 text-slate-800 font-semibold border-b border-slate-100"
                  >
                    <UserPlus className="w-4 h-4 text-[#1769AA]" />
                    <div>
                      <div>Manual User Registration</div>
                      <div className="text-[10px] text-slate-500 font-normal">
                        Create &amp; Approve Staff-Managed Accounts
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSwitchToERP("activate-account");
                      setPortalDropdownOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-emerald-50 flex items-center gap-2.5 text-emerald-900 font-semibold border-b border-slate-100"
                  >
                    <KeyRound className="w-4 h-4 text-emerald-600" />
                    <div>
                      <div>Activate Invited Account</div>
                      <div className="text-[10px] text-emerald-700 font-normal">
                        Single-Use Token Password Setup
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSwitchToERP("catalogue");
                      setPortalDropdownOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-amber-50 flex items-center gap-2.5 text-amber-900 font-bold border-b border-slate-100"
                  >
                    <FileCheck2 className="w-4 h-4 text-amber-600" />
                    <div>
                      <div className="text-amber-900">Master Feature Blueprint</div>
                      <div className="text-[10px] text-amber-700 font-normal">
                        All 84 Modules &amp; Baseline PDF
                      </div>
                    </div>
                  </button>

                  {/* Academics & Learning */}
                  <div className="px-3 pt-2 pb-1 text-[10px] uppercase font-extrabold text-blue-700 bg-blue-50/60">
                    Academics &amp; Learning
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onSwitchToERP("student");
                      setPortalDropdownOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-blue-50 flex items-center gap-2.5 text-blue-900 font-semibold"
                  >
                    <GraduationCap className="w-4 h-4 text-blue-700 shrink-0" />
                    <div>
                      <div>Student Dashboard</div>
                      <div className="text-[10px] text-slate-500 font-normal">HCA/STU/2026/001 Portal</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSwitchToERP("lecturer");
                      setPortalDropdownOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-blue-50 flex items-center gap-2.5 text-slate-700"
                  >
                    <UserCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                    <div>
                      <div>Lecturer / Trainer Portal</div>
                      <div className="text-[10px] text-slate-500">Module 18 Faculty Workspace</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSwitchToERP("examination");
                      setPortalDropdownOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-blue-50 flex items-center gap-2.5 text-slate-700"
                  >
                    <FileCheck2 className="w-4 h-4 text-purple-600 shrink-0" />
                    <div>
                      <div>Examinations &amp; CBT Engine</div>
                      <div className="text-[10px] text-slate-500">63 Question Types &amp; CBT Runner</div>
                    </div>
                  </button>
                  <button
                    onClick={() => {
                      onSwitchToERP("library");
                      setPortalDropdownOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-blue-50 flex items-center gap-2.5 text-slate-700"
                  >
                    <BookOpen className="w-4 h-4 text-teal-600 shrink-0" />
                    <div>
                      <div>Central Library Management</div>
                      <div className="text-[10px] text-slate-500">Circulation, Barcodes &amp; E-Books</div>
                    </div>
                  </button>

                  {/* Admissions & Registry */}
                  <div className="px-3 pt-2 pb-1 text-[10px] uppercase font-extrabold text-indigo-700 bg-indigo-50/60 border-t border-slate-100">
                    Admissions &amp; Registry
                  </div>
                  <button
                    onClick={() => {
                      onSwitchToERP("admissions");
                      setPortalDropdownOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-blue-50 flex items-center gap-2.5 text-slate-700"
                  >
                    <Users className="w-4 h-4 text-blue-600 shrink-0" />
                    <div>
                      <div>Admissions &amp; Enrolment</div>
                      <div className="text-[10px] text-slate-500">Applications, Offers &amp; Enrolment</div>
                    </div>
                  </button>
                  <button
                    onClick={() => {
                      onSwitchToERP("registrar");
                      setPortalDropdownOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-blue-50 flex items-center gap-2.5 text-slate-700"
                  >
                    <Building2 className="w-4 h-4 text-slate-700 shrink-0" />
                    <div>
                      <div>Academic Registrar Dashboard</div>
                      <div className="text-[10px] text-slate-500">Module 19 Transcripts (TRX), Roll &amp; Deferments</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSwitchToERP("finance");
                      setPortalDropdownOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-blue-50 flex items-center gap-2.5 text-slate-700"
                  >
                    <CreditCard className="w-4 h-4 text-emerald-700" />
                    <div>
                      <div>Finance &amp; Accounts</div>
                      <div className="text-[10px] text-slate-500">Module 20 M-Pesa &amp; Receipts</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSwitchToERP("admissions");
                      setPortalDropdownOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-blue-50 flex items-center gap-2.5 text-slate-700"
                  >
                    <Users className="w-4 h-4 text-blue-600" />
                    <div>
                      <div>Admissions &amp; Enrolment</div>
                      <div className="text-[10px] text-slate-500">Module 24 Offers &amp; Intake</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSwitchToERP("library");
                      setPortalDropdownOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-blue-50 flex items-center gap-2.5 text-slate-700"
                  >
                    <BookOpen className="w-4 h-4 text-amber-700" />
                    <div>
                      <div>Library Management</div>
                      <div className="text-[10px] text-slate-500">Module 22 Physical &amp; E-Books</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSwitchToERP("examination");
                      setPortalDropdownOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-blue-50 flex items-center gap-2.5 text-slate-700"
                  >
                    <FileCheck2 className="w-4 h-4 text-indigo-700" />
                    <div>
                      <div>Examinations &amp; CBT</div>
                      <div className="text-[10px] text-slate-500">Module 23 Question Bank &amp; Tests</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSwitchToERP("generator");
                      setPortalDropdownOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-blue-50 flex items-center gap-2.5 text-slate-700"
                  >
                    <Sparkles className="w-4 h-4 text-amber-600 shrink-0" />
                    <div>
                      <div>Central Reg Generator</div>
                      <div className="text-[10px] text-slate-500">HCA/<wbr/>STAFF/2026/001 Engine</div>
                    </div>
                  </button>
                  {/* Finance & HR */}
                  <div className="px-3 pt-2 pb-1 text-[10px] uppercase font-extrabold text-emerald-800 bg-emerald-50/60 border-t border-slate-100">
                    Finance &amp; Operations
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onSwitchToERP("finance");
                      setPortalDropdownOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-blue-50 flex items-center gap-2.5 text-slate-700"
                  >
                    <CreditCard className="w-4 h-4 text-emerald-700 shrink-0" />
                    <div>
                      <div>Finance &amp; Lipa na M-Pesa</div>
                      <div className="text-[10px] text-slate-500">STK Push, Fee Structures &amp; Receipts</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSwitchToERP("hr");
                      setPortalDropdownOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-blue-50 flex items-center gap-2.5 text-slate-700"
                  >
                    <Briefcase className="w-4 h-4 text-blue-700 shrink-0" />
                    <div>
                      <div>HR &amp; Staff People Ops</div>
                      <div className="text-[10px] text-slate-500">Contracts, Leave &amp; Teaching Hours</div>
                    </div>
                  </button>
                  <button
                    onClick={() => {
                      onSwitchToERP("staff-users");
                      setPortalDropdownOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-blue-50 flex items-center gap-2.5 text-slate-700"
                  >
                    <KeyRound className="w-4 h-4 text-indigo-700 shrink-0" />
                    <div>
                      <div>Staff User Management</div>
                      <div className="text-[10px] text-slate-500">Platform Accounts, RBAC &amp; Invitations</div>
                    </div>
                  </button>

                  {/* Campus Ops & Student Welfare */}
                  <div className="px-3 pt-2 pb-1 text-[10px] uppercase font-extrabold text-amber-800 bg-amber-50/60 border-t border-slate-100">
                    Campus Life &amp; Compliance
                  </div>
                  <button
                    onClick={() => {
                      onSwitchToERP("hostels");
                      setPortalDropdownOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-blue-50 flex items-center gap-2.5 text-slate-700"
                  >
                    <BedDouble className="w-4 h-4 text-teal-600 shrink-0" />
                    <div>
                      <div>Hostels &amp; Student Welfare</div>
                      <div className="text-[10px] text-slate-500">Beds, Stays, Billing &amp; Support</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSwitchToERP("community");
                      setPortalDropdownOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-blue-50 flex items-center gap-2.5 text-slate-700"
                  >
                    <Vote className="w-4 h-4 text-red-600 shrink-0" />
                    <div>
                      <div>Elections, Clubs &amp; Alumni</div>
                      <div className="text-[10px] text-slate-500">Secret Ballots &amp; Campus Societies</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSwitchToERP("engagement");
                      setPortalDropdownOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-blue-50 flex items-center gap-2.5 text-slate-700"
                  >
                    <Bell className="w-4 h-4 text-amber-600 shrink-0" />
                    <div>
                      <div>Notices, Guardians &amp; Careers</div>
                      <div className="text-[10px] text-slate-500">Broadcasts, Parent Consent &amp; Attachments</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSwitchToERP("quality-reports");
                      setPortalDropdownOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-blue-50 flex items-center gap-2.5 text-slate-700"
                  >
                    <BarChart3 className="w-4 h-4 text-emerald-700 shrink-0" />
                    <div>
                      <div>Docs, Quality &amp; Reports</div>
                      <div className="text-[10px] text-slate-500">TVETA Audit, Vault &amp; CSV Analytics</div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onSwitchToERP("campus-services");
                      setPortalDropdownOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-blue-50 flex items-center gap-2.5 text-slate-700"
                  >
                    <QrCode className="w-4 h-4 text-[#153b70] shrink-0" />
                    <div>
                      <div>Credentials, CRM &amp; Services</div>
                      <div className="text-[10px] text-slate-500">QR Verify, CRM Pipeline &amp; Compliance</div>
                    </div>
                  </button>

                  {/* AI & Governance */}
                  <div className="px-3 pt-2 pb-1 text-[10px] uppercase font-extrabold text-purple-800 bg-purple-50/60 border-t border-slate-100">
                    AI &amp; Support Systems
                  </div>
                  <button
                    onClick={() => {
                      onSwitchToERP("chatbot-admin");
                      setPortalDropdownOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-blue-50 flex items-center gap-2.5 text-slate-700"
                  >
                    <Headphones className="w-4 h-4 text-blue-600 shrink-0" />
                    <div>
                      <div>Chatbot &amp; AI Service Desk</div>
                      <div className="text-[10px] text-slate-500">Modules 36-39 KB &amp; Escalations</div>
                    </div>
                  </button>
                  <button
                    onClick={() => {
                      onSwitchToERP("ai-governance");
                      setPortalDropdownOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-blue-50 flex items-center gap-2.5 text-slate-700"
                  >
                    <ShieldCheck className="w-4 h-4 text-indigo-600 shrink-0" />
                    <div>
                      <div>AI Governance Centre</div>
                      <div className="text-[10px] text-slate-500">Modules 40-42 Quotas &amp; Indexing</div>
                    </div>
                  </button>
                  <button
                    onClick={() => {
                      onSwitchToERP("ai-support");
                      setPortalDropdownOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-blue-50 flex items-center gap-2.5 text-slate-700"
                  >
                    <LifeBuoy className="w-4 h-4 text-[#d92332] shrink-0" />
                    <div>
                      <div>AI Support &amp; Help Centre</div>
                      <div className="text-[10px] text-slate-500">Module 43 Assistants &amp; Tickets</div>
                    </div>
                  </button>
                  <button
                    onClick={() => {
                      onSwitchToERP("catalogue");
                      setPortalDropdownOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-amber-50 flex items-center gap-2.5 text-amber-900 font-bold border-t border-slate-100"
                  >
                    <FileCheck2 className="w-4 h-4 text-amber-600 shrink-0" />
                    <div>
                      <div className="text-amber-900">Master Feature Blueprint</div>
                      <div className="text-[10px] text-amber-700 font-normal">47 Modules Specification &amp; PDF</div>
                    </div>
                  </button>

                  {/* ALL PORTALS LAUNCHER BUTTON */}
                  <div className="p-2 border-t border-slate-200 bg-slate-50">
                    <button
                      type="button"
                      onClick={() => {
                        setPortalDropdownOpen(false);
                        ctx?.openSwitcher?.();
                      }}
                      className="w-full py-2 px-3 bg-[#092c60] hover:bg-[#061d40] text-white rounded-lg font-bold text-xs flex items-center justify-center gap-2 shadow-xs transition"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                      <span>Open All 20 Portals Hub...</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Main Sticky Header Container */}
      <div className="max-w-[1510px] mx-auto px-4 sm:px-6 min-h-[76px] flex items-center justify-between gap-5">
        {/* College Brand */}
        <a
          href="/"
          onClick={(e) => navigateTarget({ page: "home" }, e)}
          className="flex items-center gap-3 shrink-0 group select-none"
        >
          <div className="w-10 h-11 rounded-lg bg-gradient-to-br from-[#254878] to-[#10294f] flex items-center justify-center text-white shadow-sm group-hover:scale-105 transition-transform">
            <GraduationCap className="w-6 h-6" strokeWidth={2} />
          </div>
          <div className="min-w-[162px]">
            <div className="text-[17px] leading-tight font-black tracking-tight text-[#193968] whitespace-nowrap">
              HI-TECH <span className="text-[#e31c32]">COLLEGE</span>
            </div>
            <p className="mt-0.5 text-[9px] font-semibold tracking-wider text-[#536783] uppercase">
              Technology &amp; Applied Sciences · Kenya
            </p>
          </div>
        </a>

        {/* Desktop Navigation */}
        <nav aria-label="Main navigation" className="hidden xl:flex items-center justify-center gap-3.5 2xl:gap-5 flex-1 h-[76px]">
          {NAVIGATION_ITEMS.map((item) => {
            const active = isNavItemActive(item);
            const hasChildren = Boolean(item.children && item.children.length > 0);
            const isCombinedMenu = item.id === "departments-staff";

            return (
              <div
                key={item.id}
                className="relative h-full flex items-center group"
              >
                <a
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  onClick={(e) => navigateTarget(item.target, e)}
                  className={`relative h-full flex items-center gap-1 text-[12px] whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? "text-[#193968] font-bold"
                      : "text-[#3d4e69] hover:text-[#193968] font-medium"
                  }`}
                >
                  <span>{item.label}</span>
                  {hasChildren && (
                    <ChevronDown
                      size={13}
                      className="transition-transform duration-150 group-hover:rotate-180"
                    />
                  )}
                  <span
                    className={`absolute left-0 right-0 bottom-3.5 h-[3px] rounded-full bg-[#214b88] transition-opacity duration-150 ${
                      active ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                    }`}
                  />
                </a>

                {hasChildren && item.children && (
                  <div
                    className={`absolute top-[calc(100%-2px)] left-0 ${
                      isCombinedMenu ? "min-w-[280px] max-h-[75vh] overflow-y-auto" : "min-w-[235px]"
                    } p-2.5 bg-white border border-[#e6ebf2] border-t-[3px] border-t-[#e31c32] rounded-b-lg shadow-[0_12px_30px_rgba(12,35,70,0.15)] opacity-0 invisible translate-y-2 pointer-events-none group-hover:opacity-100 group-hover:visible group-hover:translate-y-0 group-hover:pointer-events-auto group-focus-within:opacity-100 group-focus-within:visible group-focus-within:translate-y-0 group-focus-within:pointer-events-auto transition-all duration-150 z-50`}
                  >
                    <div className="px-2.5 py-2 text-xs font-extrabold text-[#193968] border-b border-[#edf0f5] mb-1">
                      {item.label}
                    </div>
                    <div className="space-y-0.5">
                      {item.children.map((child, idx) =>
                        child.isSectionHeader ? (
                          <a
                            key={`${child.label}-${idx}`}
                            href={child.href}
                            onClick={(e) => navigateTarget(child.target, e)}
                            className="mt-1.5 first:mt-0 block px-3 py-2 rounded text-[11px] font-black uppercase tracking-wider text-[#193968] bg-[#f0f4fa] border-l-[3px] border-l-[#e31c32] hover:bg-[#e4ecf7] transition-colors"
                          >
                            {child.label}
                          </a>
                        ) : (
                          <a
                            key={`${child.label}-${idx}`}
                            href={child.href}
                            onClick={(e) => navigateTarget(child.target, e)}
                            className="group/link flex items-center justify-between gap-3 px-3 py-2 rounded text-xs text-[#465671] hover:bg-[#f0f4fa] hover:text-[#193968] hover:pl-3.5 transition-all"
                          >
                            <span>{child.label}</span>
                            <ArrowRight
                              size={14}
                              className="text-[#e31c32] opacity-0 group-hover/link:opacity-100 transition-opacity shrink-0"
                            />
                          </a>
                        )
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Primary CTA Button */}
        <div className="hidden sm:flex items-center gap-3 shrink-0">
          <a
            href="/apply"
            onClick={(e) => navigateTarget({ page: "apply" }, e)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#1c3f75] hover:bg-[#e31c32] text-white rounded-lg text-xs font-extrabold whitespace-nowrap shrink-0 shadow-sm transition-all hover:-translate-y-0.5"
          >
            <span>Apply Now</span>
            <ArrowRight size={15} />
          </a>
        </div>

        {/* Mobile Controls */}
        <div className="xl:hidden flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenPortalModal}
            className="sm:hidden bg-[#d92332] text-white px-3 py-2 rounded-lg font-semibold text-xs min-h-[40px]"
          >
            Portal
          </button>
          <button
            type="button"
            aria-expanded={mobileMenuOpen}
            aria-controls="ht-mobile-navigation"
            aria-label={mobileMenuOpen ? "Close navigation" : "Open navigation"}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="min-w-[44px] min-h-[44px] rounded-lg bg-[#f0f3f8] text-[#193968] flex items-center justify-center hover:bg-slate-200 transition-colors"
          >
            {mobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
          </button>
        </div>
      </div>

      {/* Responsive Mobile & Tablet Navigation Drawer */}
      <div
        id="ht-mobile-navigation"
        aria-hidden={!mobileMenuOpen}
        className={`xl:hidden border-t border-[#e9edf3] bg-white px-5 pb-6 pt-3 max-h-[calc(100dvh-120px)] overflow-y-auto shadow-lg ${
          mobileMenuOpen ? "block" : "hidden"
        }`}
      >
        <div className="p-3 bg-blue-50 rounded-lg border border-blue-100 mb-3 flex items-center justify-between">
          <div>
            <div className="text-xs font-bold text-[#193968]">Student Portal Fast Access</div>
            <div className="text-[11px] text-[#536783]">Login with HCA/STU/2026/001</div>
          </div>
          <button
            type="button"
            tabIndex={mobileMenuOpen ? 0 : -1}
            onClick={() => {
              onOpenPortalModal();
              closeMenus();
            }}
            className="bg-[#e31c32] text-white px-3 py-2 rounded-md font-bold text-xs min-h-[40px]"
          >
            Sign In
          </button>
        </div>

        <nav aria-label="Mobile college navigation" className="divide-y divide-[#edf0f5]">
          {NAVIGATION_ITEMS.map((item) => {
            const active = isNavItemActive(item);
            const hasChildren = Boolean(item.children && item.children.length > 0);
            const isExpanded = expandedMenu === item.id;

            return (
              <div key={item.id} className="py-1">
                <div className="flex items-center justify-between">
                  <a
                    href={item.href}
                    tabIndex={mobileMenuOpen ? 0 : -1}
                    aria-current={active ? "page" : undefined}
                    onClick={(e) => navigateTarget(item.target, e)}
                    className={`flex-1 py-3 px-1 text-sm font-semibold ${
                      active ? "text-[#e31c32]" : "text-[#344966]"
                    }`}
                  >
                    {item.label}
                  </a>
                  {hasChildren && (
                    <button
                      type="button"
                      tabIndex={mobileMenuOpen ? 0 : -1}
                      aria-label={`Toggle ${item.label} submenu`}
                      aria-expanded={isExpanded}
                      onClick={() => toggleSubmenu(item.id)}
                      className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#193968]"
                    >
                      <ChevronDown
                        size={18}
                        className={`transition-transform duration-150 ${
                          isExpanded ? "rotate-180" : ""
                        }`}
                      />
                    </button>
                  )}
                </div>

                {hasChildren && isExpanded && item.children && (
                  <div className="pb-3 pl-3.5 flex flex-col gap-0.5">
                    {item.children.map((child, idx) => (
                      <a
                        key={`${child.label}-${idx}`}
                        href={child.href}
                        tabIndex={mobileMenuOpen ? 0 : -1}
                        onClick={(e) => navigateTarget(child.target, e)}
                        className={`py-2 px-3 text-xs border-l-2 ${
                          child.isSectionHeader
                            ? "border-[#193968] bg-[#f0f4fa] text-[#193968] font-black uppercase tracking-wider mt-1.5"
                            : "border-[#e31c32] text-[#536783] hover:text-[#193968] hover:bg-slate-50 font-medium"
                        }`}
                      >
                        {child.label}
                      </a>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        <div className="pt-4 space-y-2.5">
          <a
            href="/apply"
            tabIndex={mobileMenuOpen ? 0 : -1}
            onClick={(e) => navigateTarget({ page: "apply" }, e)}
            className="flex items-center justify-center gap-2 w-full py-3 rounded-lg bg-[#193968] text-white text-xs font-extrabold"
          >
            <span>Apply Now</span>
            <ArrowRight size={16} />
          </a>

          <button
            type="button"
            tabIndex={mobileMenuOpen ? 0 : -1}
            onClick={() => {
              onOpenPortalModal();
              closeMenus();
            }}
            className="flex items-center justify-center w-full py-3 rounded-lg bg-[#edf2fa] border border-[#dce5f1] text-[#193968] text-xs font-extrabold"
          >
            Student Portal Login
          </button>
        </div>
      </div>
    </header>
  );
}
```


---

## `src/website/components/index.ts`

```typescript
export { default as Hero } from './Hero.tsx';
export { default as PublicVerifyEnquireModals } from './PublicVerifyEnquireModals.tsx';
export { default as CookieConsentBanner } from './CookieConsentBanner.tsx';
export { default as WebsiteFooter } from './WebsiteFooter.tsx';
export { default as CourseCard } from './CourseCard.tsx';
export { default as WebsiteHeader } from './WebsiteHeader.tsx';
export { default as CollegeChatbot } from './CollegeChatbot.tsx';
export { default as PortalAccessModal } from './PortalAccessModal.tsx';
```


---

## `src/website/events/EventDetailPage.tsx`

```tsx
import React, { useEffect, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Calendar,
  Car,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Globe,
  Info,
  Mail,
  MapPin,
  MessageSquare,
  Phone,
  ShieldAlert,
  Star,
  UserCheck,
  Video,
} from "lucide-react";
import { publicEventsApi, type PublicEventDetail } from "./eventsApi";
import { mapEventBannerPath } from "./eventBannerKeys";

interface EventDetailPageProps {
  slug: string;
  onBackToEvents: () => void;
  onRegisterEvent: (eventId: string) => void;
  resolveBannerUrl?: (url?: string | null, category?: string) => string | null;
}

function formatReadableDate(dateStr: string): string {
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString("en-KE", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function formatDeadline(isoStr: string): string {
  const parsed = new Date(isoStr);
  if (Number.isNaN(parsed.getTime())) return isoStr;
  return parsed.toLocaleString("en-KE", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function EventDetailPage({
  slug,
  onBackToEvents,
  onRegisterEvent,
  resolveBannerUrl,
}: EventDetailPageProps) {
  const resolveBanner = (url?: string | null, category?: string) =>
    resolveBannerUrl ? resolveBannerUrl(url, category) : mapEventBannerPath(url, category);

  const [event, setEvent] = useState<PublicEventDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  // Feedback form state
  const [fbName, setFbName] = useState("");
  const [fbRegNo, setFbRegNo] = useState("");
  const [fbAnonymous, setFbAnonymous] = useState(false);
  const [fbOverall, setFbOverall] = useState(5);
  const [fbSpeaker, setFbSpeaker] = useState(5);
  const [fbOrg, setFbOrg] = useState(5);
  const [fbVenue, setFbVenue] = useState(5);
  const [fbNps, setFbNps] = useState(9);
  const [fbComments, setFbComments] = useState("");
  const [fbTopic, setFbTopic] = useState("");
  const [fbSubmitting, setFbSubmitting] = useState(false);
  const [fbMessage, setFbMessage] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    publicEventsApi
      .getDetail(slug)
      .then((detail) => {
        if (!cancelled) setEvent(detail);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Unable to load event details.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  const handleCopyShareLink = async () => {
    if (typeof window === "undefined" || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleFeedbackSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!event) return;
    setFbSubmitting(true);
    setFbMessage(null);
    try {
      await publicEventsApi.submitFeedback(event.slug, {
        respondentName: fbAnonymous ? undefined : fbName,
        registrationNumber: fbRegNo || undefined,
        isAnonymous: fbAnonymous,
        overallRating: fbOverall,
        speakerRating: fbSpeaker,
        organisationRating: fbOrg,
        venueRating: fbVenue,
        recommendNps: fbNps,
        comments: fbComments,
        futureTopicInterest: fbTopic,
      });
      setFbMessage({
        ok: true,
        text: "Thank you for rating this event! Your evaluation has been recorded.",
      });
      setFbComments("");
      setFbTopic("");
      const updated = await publicEventsApi.getDetail(event.slug);
      setEvent(updated);
    } catch (err) {
      setFbMessage({
        ok: false,
        text: err instanceof Error ? err.message : "Unable to submit feedback.",
      });
    } finally {
      setFbSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-16 text-center text-sm text-slate-600">
        Loading event details...
      </div>
    );
  }

  if (error || !event) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-black text-[#102D50]">Event Unavailable</h1>
        <p className="text-sm text-slate-600">{error || "The requested event could not be found."}</p>
        <button
          type="button"
          onClick={onBackToEvents}
          className="inline-flex items-center gap-2 rounded-xl bg-[#102D50] text-white px-5 py-2.5 text-sm font-bold cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to All Events
        </button>
      </div>
    );
  }

  const occupancyPct = Math.min(100, Math.round((event.registeredCount / Math.max(1, event.capacity)) * 100));
  const bannerSrc = resolveBanner(event.bannerImageUrl, event.category);

  return (
    <div className="bg-[#F4F7FB] min-h-screen pb-16">
      {/* Top Breadcrumb + Hero Banner */}
      <div className="bg-[#102D50] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
            <button
              type="button"
              onClick={onBackToEvents}
              className="inline-flex items-center gap-2 text-xs font-bold text-slate-200 hover:text-white cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Events Calendar</span>
            </button>

            <div className="flex flex-wrap items-center gap-2">
              <a
                href={`/api/public/events/${encodeURIComponent(event.slug)}/ics`}
                download={`${event.slug}.ics`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 px-3 py-1.5 text-xs font-semibold text-white transition-colors"
              >
                <Download className="w-3.5 h-3.5 text-[#ffc928]" />
                <span>Add to Calendar (.ics)</span>
              </a>
              <button
                type="button"
                onClick={handleCopyShareLink}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 px-3 py-1.5 text-xs font-semibold text-white transition-colors cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{copiedLink ? "Link Copied" : "Share Event Link"}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-lg bg-[#B83232] px-3 py-1 text-xs font-bold">
                  {event.category}
                </span>
                <span className="rounded-lg bg-white/15 px-3 py-1 text-xs font-bold inline-flex items-center gap-1.5">
                  {event.mode === "ONLINE" ? (
                    <Video className="w-3.5 h-3.5 text-[#ffc928]" />
                  ) : event.mode === "HYBRID" ? (
                    <Globe className="w-3.5 h-3.5 text-[#ffc928]" />
                  ) : (
                    <MapPin className="w-3.5 h-3.5 text-[#ffc928]" />
                  )}
                  {event.mode}
                </span>
                <span
                  className={`rounded-lg px-3 py-1 text-xs font-bold ${
                    event.isPaid ? "bg-amber-400 text-[#102D50]" : "bg-emerald-600 text-white"
                  }`}
                >
                  {event.isPaid
                    ? `Registration Fee: ${event.feeCurrency} ${event.feeAmount.toLocaleString()}`
                    : "Free Admission"}
                </span>
                {event.status === "CANCELLED" && (
                  <span className="rounded-lg bg-red-600 text-white px-3 py-1 text-xs font-black">
                    CANCELLED
                  </span>
                )}
              </div>

              <h1 className="text-2xl sm:text-4xl font-black tracking-tight leading-tight">
                {event.title}
              </h1>
              <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
                {event.shortDescription}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 text-xs sm:text-sm text-slate-100">
                <div className="flex items-center gap-2.5">
                  <Calendar className="w-4 h-4 text-[#ffc928] shrink-0" />
                  <span>{formatReadableDate(event.eventDate)}</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Clock className="w-4 h-4 text-[#ffc928] shrink-0" />
                  <span>
                    {event.startTime} – {event.endTime}
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <MapPin className="w-4 h-4 text-[#ffc928] shrink-0" />
                  <span>{event.venue}</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <Building2 className="w-4 h-4 text-[#ffc928] shrink-0" />
                  <span>{event.organisingDepartmentName}</span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="rounded-2xl overflow-hidden border border-white/20 bg-slate-900 shadow-lg aspect-[16/10]">
                {bannerSrc ? (
                  <img
                    src={bannerSrc}
                    alt={event.title}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#1769AA] to-[#102D50]">
                    <Calendar className="w-16 h-16 text-white/40" />
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Main Detail Column */}
        <div className="lg:col-span-8 space-y-6">
          {/* Overview */}
          <section className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm space-y-4">
            <h2 className="text-lg font-black text-[#102D50]">About This Event</h2>
            <div className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
              {event.fullDescription}
            </div>
            {(event.tags || []).length > 0 && (
              <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
                {event.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-lg bg-[#F4F7FB] border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-[#102D50]"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            )}
          </section>

          {/* Programme / Schedule */}
          {event.schedules.length > 0 && (
            <section className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm space-y-4">
              <h2 className="text-lg font-black text-[#102D50]">Programme &amp; Schedule</h2>
              <div className="divide-y divide-slate-100">
                {event.schedules.map((item) => (
                  <div key={item.id} className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row gap-3 sm:gap-5">
                    <div className="sm:w-44 shrink-0">
                      <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#F5EBDD] text-[#102D50] px-2.5 py-1 text-xs font-bold tabular-nums">
                        <Clock className="w-3.5 h-3.5 text-[#B83232]" />
                        {item.timeRange}
                      </span>
                    </div>
                    <div className="space-y-1 flex-1">
                      <h3 className="text-sm font-bold text-[#102D50]">{item.title}</h3>
                      {item.description && (
                        <p className="text-xs text-slate-600 leading-relaxed">{item.description}</p>
                      )}
                      <div className="flex flex-wrap gap-3 text-[11px] font-semibold text-slate-500 pt-0.5">
                        {item.speakerName && <span>Lead: {item.speakerName}</span>}
                        {item.location && <span>Room: {item.location}</span>}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Speakers & Guests */}
          {event.speakers.length > 0 && (
            <section className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm space-y-4">
              <h2 className="text-lg font-black text-[#102D50]">Featured Speakers &amp; Facilitators</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {event.speakers.map((speaker) => (
                  <div
                    key={speaker.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 flex items-start gap-3.5"
                  >
                    <div className="w-12 h-12 rounded-xl bg-[#102D50] text-white flex items-center justify-center font-black text-sm shrink-0">
                      {speaker.name
                        .split(" ")
                        .slice(0, 2)
                        .map((n) => n[0])
                        .join("")}
                    </div>
                    <div className="space-y-1">
                      <h3 className="text-sm font-bold text-[#102D50]">{speaker.name}</h3>
                      <p className="text-xs font-semibold text-[#1769AA]">
                        {speaker.roleTitle} · {speaker.organization}
                      </p>
                      {speaker.bio && <p className="text-xs text-slate-600 leading-relaxed">{speaker.bio}</p>}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Media Showcase (Consent Verified Public Assets) */}
          {(event.publicMedia || []).length > 0 && (
            <section className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm space-y-4">
              <h2 className="text-lg font-black text-[#102D50]">Event Media &amp; Brochures</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {event.publicMedia.map((m) => {
                  const mediaSrc = resolveBanner(m.url, event.category);
                  return (
                    <div
                      key={m.id}
                      className="rounded-xl border border-slate-200 overflow-hidden bg-slate-50"
                    >
                      {mediaSrc && m.mediaType === "PHOTO" && (
                        <img
                          src={mediaSrc}
                          alt={m.altText || m.title}
                          className="w-full h-36 object-cover"
                        />
                      )}
                      <div className="p-3.5 space-y-1 text-xs">
                        <span className="text-[10px] font-extrabold uppercase text-[#1769AA]">
                          {m.mediaType}
                        </span>
                        <h3 className="font-bold text-[#102D50]">{m.title}</h3>
                        {m.caption && <p className="text-slate-600">{m.caption}</p>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Target Audience, Requirements, Accessibility & Parking */}
          <section className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <h3 className="text-sm font-black text-[#102D50] flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-[#1769AA]" />
                <span>Target Audience</span>
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">{event.targetAudience}</p>
            </div>
            <div className="space-y-1.5">
              <h3 className="text-sm font-black text-[#102D50] flex items-center gap-2">
                <Info className="w-4 h-4 text-[#B83232]" />
                <span>Entry &amp; Preparation Requirements</span>
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                {event.requirements || "Standard HI-TECH College visitor or student identification."}
              </p>
            </div>
            {event.accessibilityInfo && (
              <div className="space-y-1">
                <h3 className="text-xs font-black text-[#102D50]">Accessibility</h3>
                <p className="text-xs text-slate-600">{event.accessibilityInfo}</p>
              </div>
            )}
            {event.parkingInfo && (
              <div className="space-y-1">
                <h3 className="text-xs font-black text-[#102D50] flex items-center gap-1.5">
                  <Car className="w-3.5 h-3.5 text-[#1769AA]" />
                  <span>Parking &amp; Arrivals</span>
                </h3>
                <p className="text-xs text-slate-600">{event.parkingInfo}</p>
              </div>
            )}
          </section>

          {/* Post-Event Feedback & Participant Rating Survey */}
          {event.feedbackEnabled && (
            <section
              id="event-feedback-section"
              className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                <div>
                  <h2 className="text-lg font-black text-[#102D50] flex items-center gap-2">
                    <MessageSquare className="w-5 h-5 text-[#1769AA]" />
                    <span>Event Evaluation &amp; Participant Feedback</span>
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Share feedback after attending to help HI-TECH College improve sessions.
                  </p>
                </div>
                {event.feedbackSummary && (
                  <div className="flex items-center gap-2 text-xs font-mono tabular-nums">
                    <span className="inline-flex items-center gap-1 rounded-xl bg-[#F5EBDD] text-[#102D50] px-3 py-1.5 font-bold">
                      <Star className="w-3.5 h-3.5 text-[#B83232]" />
                      {event.feedbackSummary.averageRating || "—"} / 5
                    </span>
                    <span className="rounded-xl bg-slate-100 text-slate-700 px-3 py-1.5 font-bold">
                      NPS {event.feedbackSummary.npsScore} ({event.feedbackSummary.responseCount})
                    </span>
                  </div>
                )}
              </div>

              {fbMessage && (
                <div
                  role="status"
                  className={`rounded-xl border p-3.5 text-xs font-semibold ${
                    fbMessage.ok
                      ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                      : "bg-red-50 border-red-200 text-red-900"
                  }`}
                >
                  {fbMessage.text}
                </div>
              )}

              <form onSubmit={handleFeedbackSubmit} className="space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold text-[#102D50] mb-1">Your Name</label>
                    <input
                      type="text"
                      disabled={fbAnonymous}
                      value={fbName}
                      onChange={(e) => setFbName(e.target.value)}
                      placeholder={fbAnonymous ? "Anonymous submission" : "e.g. Amina Wanjiku"}
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 text-[#102D50] disabled:bg-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-[#102D50] mb-1">
                      Registration Number (Optional)
                    </label>
                    <input
                      type="text"
                      value={fbRegNo}
                      onChange={(e) => setFbRegNo(e.target.value)}
                      placeholder="HTE-EVT-2026-..."
                      className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono text-[#102D50]"
                    />
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={fbAnonymous}
                    onChange={(e) => setFbAnonymous(e.target.checked)}
                  />
                  <span>Submit anonymously</span>
                </label>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  {[
                    { label: "Overall (1-5)", val: fbOverall, set: setFbOverall, max: 5, min: 1 },
                    { label: "Speakers (1-5)", val: fbSpeaker, set: setFbSpeaker, max: 5, min: 1 },
                    { label: "Organisation", val: fbOrg, set: setFbOrg, max: 5, min: 1 },
                    { label: "Venue / Audio", val: fbVenue, set: setFbVenue, max: 5, min: 1 },
                    { label: "Recommend NPS (0-10)", val: fbNps, set: setFbNps, max: 10, min: 0 },
                  ].map((r) => (
                    <div key={r.label}>
                      <label className="block font-bold text-[#102D50] mb-1">{r.label}</label>
                      <input
                        type="number"
                        min={r.min}
                        max={r.max}
                        value={r.val}
                        onChange={(e) => r.set(Number(e.target.value))}
                        className="w-full rounded-xl border border-slate-300 px-3 py-2 font-mono tabular-nums"
                      />
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <textarea
                    rows={2}
                    value={fbComments}
                    onChange={(e) => setFbComments(e.target.value)}
                    placeholder="Key highlights or suggestions for improvement..."
                    className="rounded-xl border border-slate-300 p-3 text-[#102D50]"
                  />
                  <input
                    type="text"
                    value={fbTopic}
                    onChange={(e) => setFbTopic(e.target.value)}
                    placeholder="Future workshop/seminar topic you'd love next"
                    className="rounded-xl border border-slate-300 px-3 py-2 text-[#102D50]"
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={fbSubmitting}
                    className="rounded-xl bg-[#102D50] hover:bg-[#1769AA] text-white px-5 py-2.5 text-xs font-bold cursor-pointer"
                  >
                    {fbSubmitting ? "Submitting..." : "Submit Event Feedback"}
                  </button>
                </div>
              </form>
            </section>
          )}
        </div>

        {/* Right Sticky Registration & Contact Sidebar */}
        <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-24">
          <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-black text-[#102D50]">Seat Availability &amp; RSVP</h2>
              <span
                className={`rounded-lg px-2.5 py-1 text-xs font-bold ${
                  event.isRegistrationOpen
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-slate-100 text-slate-600"
                }`}
              >
                {event.isRegistrationOpen ? "Registration Open" : "Closed"}
              </span>
            </div>

            <div className="space-y-2 tabular-nums">
              <div className="flex justify-between text-xs font-semibold text-slate-600">
                <span>Registered: {event.registeredCount}</span>
                <span>Capacity: {event.capacity} ({occupancyPct}%)</span>
              </div>
              <progress
                aria-label="Event seat occupancy"
                value={event.registeredCount}
                max={Math.max(1, event.capacity)}
                className="w-full h-2.5 rounded-full overflow-hidden bg-slate-100 accent-[#1769AA]"
              />
              <p className="text-xs text-slate-600">
                {event.availableSeats > 0 ? (
                  <>
                    <strong className="text-[#102D50]">{event.availableSeats}</strong> seats remaining
                  </>
                ) : event.allowWaitlist ? (
                  <span className="text-amber-700 font-semibold">
                    Capacity filled — Waitlist registrations open ({event.waitlistCount} waiting)
                  </span>
                ) : (
                  <span className="text-red-700 font-semibold">Event capacity is full</span>
                )}
              </p>
            </div>

            <div className="rounded-xl bg-[#F4F7FB] border border-slate-200 p-3.5 space-y-2 text-xs text-slate-700">
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Registration Deadline:</span>
                <span className="font-bold text-[#102D50] text-right">
                  {formatDeadline(event.registrationDeadline)}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Fee:</span>
                <span className="font-bold text-[#102D50]">
                  {event.isPaid
                    ? `${event.feeCurrency} ${event.feeAmount.toLocaleString()}`
                    : "Free"}
                </span>
              </div>
              {event.isPaid && event.studentFeeAmount > 0 && (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Student Rate:</span>
                  <span className="font-bold text-[#1769AA]">
                    {event.feeCurrency} {event.studentFeeAmount.toLocaleString()}
                  </span>
                </div>
              )}
              <div className="flex justify-between gap-2">
                <span className="text-slate-500">Organizer Approval:</span>
                <span className="font-bold text-[#102D50]">
                  {event.requiresApproval ? "Required" : "Instant Ticket"}
                </span>
              </div>
              {event.certificateEnabled && (
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Certificate:</span>
                  <span className="font-bold text-emerald-700">{event.certificateType}</span>
                </div>
              )}
              {event.audienceRestriction !== "PUBLIC" && (
                <div className="flex items-start gap-2 pt-1 text-amber-800 bg-amber-50 rounded-lg p-2 border border-amber-200">
                  <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>
                    Restricted Access:{" "}
                    <strong>{event.audienceRestriction.replace("_", " ")}</strong>
                  </span>
                </div>
              )}
            </div>

            {event.isRegistrationOpen ? (
              <button
                type="button"
                onClick={() => onRegisterEvent(event.id)}
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#B83232] hover:bg-[#952424] text-white px-5 py-3.5 text-sm font-black shadow-sm transition-colors cursor-pointer"
              >
                <span>
                  {event.availableSeats === 0 && event.allowWaitlist
                    ? "Join Event Waitlist"
                    : "Register for This Event"}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <div className="rounded-xl bg-slate-100 border border-slate-200 p-3.5 text-xs text-slate-600 flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                <span>
                  {event.registrationClosedReason || "Registration is no longer open for this event."}
                </span>
              </div>
            )}
          </div>

          {/* Organizer Contact Card */}
          <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6 space-y-3">
            <h3 className="text-sm font-black text-[#102D50]">Official Event Contact</h3>
            <p className="text-xs text-slate-600">
              Coordinated by <strong className="text-[#102D50]">{event.organizerName}</strong> (
              {event.organisingDepartmentName}).
            </p>
            <div className="space-y-2 text-xs">
              <a
                href={`mailto:${event.contactEmail}`}
                className="flex items-center gap-2 text-[#1769AA] hover:underline"
              >
                <Mail className="w-3.5 h-3.5 shrink-0" />
                <span>{event.contactEmail}</span>
              </a>
              {event.showContactPhonePublicly && (
                <a
                  href={`tel:${event.contactPhone.replace(/\s+/g, "")}`}
                  className="flex items-center gap-2 text-[#102D50] hover:underline tabular-nums"
                >
                  <Phone className="w-3.5 h-3.5 text-[#B83232] shrink-0" />
                  <span>{event.contactPhone}</span>
                </a>
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
```


---

## `src/website/events/EventRegistrationConfirmationPage.tsx`

```tsx
import React, { useEffect, useState } from "react";
import QRCode from "qrcode";
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  KeyRound,
  MapPin,
  Printer,
  Ticket,
  XCircle,
} from "lucide-react";
import {
  getSavedEventTicketToken,
  publicEventsApi,
  saveEventTicketToken,
  type PublicRegistrationTicketView,
} from "./eventsApi";

interface EventRegistrationConfirmationPageProps {
  registrationId: string;
  initialToken?: string;
  onBackToEvents: () => void;
  onSelectEvent: (slug: string) => void;
}

export default function EventRegistrationConfirmationPage({
  registrationId,
  initialToken,
  onBackToEvents,
  onSelectEvent,
}: EventRegistrationConfirmationPageProps) {
  const [token, setToken] = useState<string>(
    () => initialToken || getSavedEventTicketToken(registrationId) || ""
  );
  const [tokenInput, setTokenInput] = useState(token);
  const [ticket, setTicket] = useState<PublicRegistrationTicketView | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(Boolean(token));
  const [error, setError] = useState<string | null>(null);

  const [cancelling, setCancelling] = useState(false);
  const [confirmCancelOpen, setConfirmCancelOpen] = useState(false);
  const [cancelNotice, setCancelNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    publicEventsApi
      .getTicket(registrationId, token)
      .then((res) => {
        if (!cancelled) {
          setTicket(res);
          saveEventTicketToken(res.id, token);
          saveEventTicketToken(res.registrationNumber, token);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Could not load your registration pass.");
          setTicket(null);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [registrationId, token]);

  useEffect(() => {
    if (!ticket?.qrToken) return;
    let active = true;
    QRCode.toDataURL(ticket.qrToken, {
      width: 240,
      margin: 1,
      color: { dark: "#102D50", light: "#FFFFFF" },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        // ignore QR canvas error
      });
    return () => {
      active = false;
    };
  }, [ticket?.qrToken]);

  const handleConfirmCancel = async () => {
    if (!ticket || !token) return;
    try {
      setCancelling(true);
      setError(null);
      const res = await publicEventsApi.cancelTicket(
        ticket.id,
        token,
        "Participant cancelled via digital ticket portal."
      );
      setTicket(res.ticket);
      setConfirmCancelOpen(false);
      setCancelNotice("Your event registration has been cancelled successfully.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to cancel registration.");
    } finally {
      setCancelling(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center text-sm text-slate-600">
        Verifying your HI-TECH College event ticket...
      </div>
    );
  }

  if (!token || (!ticket && error)) {
    return (
      <div className="bg-[#F4F7FB] min-h-screen py-12 px-4">
        <div className="max-w-lg mx-auto rounded-2xl bg-white border border-slate-200 shadow-sm p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#102D50] text-white flex items-center justify-center">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-black text-[#102D50]">Verify Ticket Access</h1>
              <p className="text-xs text-slate-600">
                Enter the secure access token provided when you registered.
              </p>
            </div>
          </div>

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 p-3 text-xs font-semibold text-red-800 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (tokenInput.trim()) {
                setToken(tokenInput.trim());
              }
            }}
            className="space-y-3"
          >
            <input
              type="text"
              required
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              placeholder="Ticket Access Token (HTE-TKT-...)"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#102D50] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA]"
            />
            <div className="flex items-center gap-3">
              <button
                type="submit"
                className="flex-1 rounded-xl bg-[#102D50] hover:bg-[#1769AA] text-white px-4 py-2.5 text-sm font-bold cursor-pointer"
              >
                Unlock Event Ticket
              </button>
              <button
                type="button"
                onClick={onBackToEvents}
                className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 cursor-pointer"
              >
                Events
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  if (!ticket) return null;

  const statusStyles: Record<string, string> = {
    CONFIRMED: "bg-emerald-100 text-emerald-800 border-emerald-200",
    PENDING: "bg-amber-100 text-amber-800 border-amber-200",
    WAITLISTED: "bg-blue-100 text-blue-800 border-blue-200",
    CANCELLED: "bg-red-100 text-red-800 border-red-200",
    REJECTED: "bg-red-100 text-red-800 border-red-200",
  };

  const canSelfCancel =
    ticket.event.allowSelfCancel &&
    !ticket.checkedIn &&
    ["CONFIRMED", "PENDING", "WAITLISTED"].includes(ticket.status);

  return (
    <div className="bg-[#F4F7FB] min-h-screen py-10 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
          <button
            type="button"
            onClick={onBackToEvents}
            className="inline-flex items-center gap-2 text-xs font-bold text-[#102D50] hover:text-[#1769AA] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to All College Events</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-slate-300 hover:border-[#102D50] px-3.5 py-2 text-xs font-bold text-[#102D50] cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Print Ticket</span>
            </button>
            {qrDataUrl && (
              <a
                href={qrDataUrl}
                download={`${ticket.registrationNumber}-qr-pass.png`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#102D50] hover:bg-[#1769AA] text-white px-3.5 py-2 text-xs font-bold"
              >
                <Download className="w-4 h-4" />
                <span>Download QR Pass</span>
              </a>
            )}
          </div>
        </div>

        {cancelNotice && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-xs font-semibold text-emerald-800">
            {cancelNotice}
          </div>
        )}

        {error && (
          <div className="rounded-xl bg-red-50 border border-red-200 p-4 text-xs font-semibold text-red-800">
            {error}
          </div>
        )}

        {/* Official Digital Ticket Card */}
        <article className="rounded-2xl bg-white border border-slate-200 shadow-lg overflow-hidden">
          <div className="bg-gradient-to-r from-[#102D50] to-[#1769AA] text-white p-6 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-white/15 flex items-center justify-center">
                <Ticket className="w-6 h-6 text-[#ffc928]" />
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#F5EBDD]">
                  HI-TECH College Official Event Pass
                </p>
                <h1 className="text-lg sm:text-xl font-black">{ticket.event.title}</h1>
              </div>
            </div>

            <span
              className={`rounded-xl border px-3 py-1.5 text-xs font-black tracking-wide ${
                statusStyles[ticket.status] || "bg-slate-100 text-slate-800"
              }`}
            >
              {ticket.status}
            </span>
          </div>

          <div className="p-6 sm:p-8 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
            {/* Registration Details */}
            <div className="md:col-span-8 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <span className="text-slate-500 block">Registration Number</span>
                  <strong className="text-base font-black text-[#102D50] font-mono">
                    {ticket.registrationNumber}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500 block">Participant Name</span>
                  <strong className="text-sm font-bold text-[#102D50]">{ticket.fullName}</strong>
                </div>
                <div>
                  <span className="text-slate-500 block">Email &amp; Phone</span>
                  <span className="font-semibold text-slate-700 block">{ticket.email}</span>
                  <span className="text-slate-600 tabular-nums">{ticket.phone}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Category &amp; Mode</span>
                  <span className="font-semibold text-[#102D50] block">
                    {ticket.participantCategory}
                  </span>
                  <span className="text-[#1769AA] font-bold">{ticket.attendanceMode}</span>
                </div>
              </div>

              <div className="rounded-xl bg-[#F4F7FB] border border-slate-200 p-4 space-y-2 text-xs text-slate-700">
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-[#1769AA] shrink-0" />
                  <span className="font-semibold">{ticket.event.eventDate}</span>
                  <Clock className="w-4 h-4 text-[#1769AA] ml-2 shrink-0" />
                  <span>
                    {ticket.event.startTime} – {ticket.event.endTime}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-[#B83232] shrink-0" />
                  <span>{ticket.event.venue}</span>
                </div>
                {ticket.event.meetingUrl && ticket.attendanceMode === "ONLINE" && (
                  <div className="flex items-center gap-2 pt-1">
                    <ExternalLink className="w-4 h-4 text-emerald-600 shrink-0" />
                    <a
                      href={ticket.event.meetingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#1769AA] font-bold hover:underline"
                    >
                      Join Online Event Session ({ticket.event.meetingUrl})
                    </a>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3 text-xs">
                {ticket.checkedIn ? (
                  <span className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 px-3 py-1.5 font-bold">
                    <CheckCircle2 className="w-4 h-4" />
                    Checked In ({ticket.checkedInAt?.slice(0, 16).replace("T", " ")})
                  </span>
                ) : (
                  <span className="text-slate-500">
                    Present this QR ticket at the registration desk on arrival.
                  </span>
                )}
              </div>
            </div>

            {/* QR Code Block */}
            <div className="md:col-span-4 flex flex-col items-center justify-center rounded-2xl bg-[#F5EBDD]/50 border border-[#e5d5bf] p-4 text-center space-y-2">
              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt={`QR Code for ${ticket.registrationNumber}`}
                  className="w-44 h-44 rounded-xl bg-white p-2 border border-slate-200 shadow-sm"
                />
              ) : (
                <div className="w-44 h-44 rounded-xl bg-white border border-slate-200 flex items-center justify-center text-xs text-slate-400">
                  Generating QR...
                </div>
              )}
              <span className="font-mono text-[11px] font-bold text-[#102D50]">
                {ticket.qrToken}
              </span>
              <span className="text-[11px] text-slate-600">
                Save Ticket Access Token: <strong className="font-mono">{token}</strong>
              </span>
            </div>
          </div>

          <div className="bg-slate-50 border-t border-slate-200 px-6 py-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
            <button
              type="button"
              onClick={() => onSelectEvent(ticket.event.slug)}
              className="text-xs font-bold text-[#1769AA] hover:underline cursor-pointer"
            >
              View Event Programme &amp; Details
            </button>

            {canSelfCancel && !confirmCancelOpen && (
              <button
                type="button"
                onClick={() => setConfirmCancelOpen(true)}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[#B83232] hover:underline cursor-pointer"
              >
                <XCircle className="w-4 h-4" />
                <span>Cancel My Registration</span>
              </button>
            )}
          </div>

          {confirmCancelOpen && (
            <div className="bg-red-50 border-t border-red-200 px-6 py-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
              <p className="text-xs font-semibold text-red-900">
                Are you sure you want to cancel your seat for {ticket.event.title}?
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmCancelOpen(false)}
                  className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  Keep Seat
                </button>
                <button
                  type="button"
                  disabled={cancelling}
                  onClick={handleConfirmCancel}
                  className="rounded-xl bg-[#B83232] hover:bg-[#952424] text-white px-3.5 py-1.5 text-xs font-bold cursor-pointer"
                >
                  {cancelling ? "Cancelling..." : "Confirm Cancellation"}
                </button>
              </div>
            </div>
          )}
        </article>
      </div>
    </div>
  );
}
```


---

## `src/website/events/EventRegistrationPage.tsx`

```tsx
import React, { useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  MapPin,
  ShieldCheck,
  Users,
} from "lucide-react";
import {
  publicEventsApi,
  saveEventTicketToken,
  type PublicEventDetail,
} from "./eventsApi";

interface EventRegistrationPageProps {
  eventId: string;
  onBackToEvent: (slug: string) => void;
  onBackToEvents: () => void;
  onRegistrationSuccess: (registrationId: string, lookupToken: string) => void;
}

const PARTICIPANT_CATEGORIES = [
  "Student",
  "Prospective Student",
  "Parent / Guardian",
  "Staff Member",
  "Alumni",
  "Industry Partner",
  "General Public",
];

export default function EventRegistrationPage({
  eventId,
  onBackToEvent,
  onBackToEvents,
  onRegistrationSuccess,
}: EventRegistrationPageProps) {
  const [event, setEvent] = useState<PublicEventDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [participantCategory, setParticipantCategory] = useState("Student");
  const [organizationOrInstitution, setOrganizationOrInstitution] = useState("");
  const [studentOrStaffNumber, setStudentOrStaffNumber] = useState("");
  const [invitationCode, setInvitationCode] = useState("");
  const [attendanceMode, setAttendanceMode] = useState<"PHYSICAL" | "ONLINE">("PHYSICAL");
  const [ticketType, setTicketType] = useState("General Admission");
  const [paymentMethod, setPaymentMethod] = useState("MPESA");
  const [paymentRef, setPaymentRef] = useState("");
  const [specialRequirements, setSpecialRequirements] = useState("");
  const [consentAccepted, setConsentAccepted] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    publicEventsApi
      .getDetail(eventId)
      .then((detail) => {
        if (!cancelled) {
          setEvent(detail);
          if (detail.mode === "ONLINE") {
            setAttendanceMode("ONLINE");
          } else {
            setAttendanceMode("PHYSICAL");
          }
          if (detail.audienceRestriction === "STAFF_ONLY") {
            setParticipantCategory("Staff Member");
            setTicketType("Staff Ticket");
          } else if (detail.audienceRestriction === "STUDENTS_ONLY") {
            setParticipantCategory("Student");
            setTicketType("Student Ticket");
          }
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : "Could not load event registration form.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [eventId]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!event) return;
    setSubmitError(null);

    try {
      setSubmitting(true);
      const res = await publicEventsApi.register(event.id, {
        fullName,
        email,
        phone,
        participantCategory,
        organizationOrInstitution,
        studentOrStaffNumber,
        attendanceMode,
        ticketType,
        paymentMethod: event.isPaid ? paymentMethod : undefined,
        paymentRef: event.isPaid ? paymentRef : undefined,
        specialRequirements,
        consentAccepted,
        invitationCode,
      });
      saveEventTicketToken(res.registration.id, res.lookupToken);
      saveEventTicketToken(res.registration.registrationNumber, res.lookupToken);
      onRegistrationSuccess(res.registration.id, res.lookupToken);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Registration failed. Please review your details.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center text-sm text-slate-600">
        Loading event registration form...
      </div>
    );
  }

  if (loadError || !event) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-black text-[#102D50]">Registration Unavailable</h1>
        <p className="text-sm text-slate-600">{loadError || "Event could not be located."}</p>
        <button
          type="button"
          onClick={onBackToEvents}
          className="rounded-xl bg-[#102D50] text-white px-5 py-2.5 text-sm font-bold cursor-pointer"
        >
          Return to Events
        </button>
      </div>
    );
  }

  return (
    <div className="bg-[#F4F7FB] min-h-screen py-10 px-4 sm:px-6">
      <div className="max-w-4xl mx-auto space-y-6">
        <button
          type="button"
          onClick={() => onBackToEvent(event.slug)}
          className="inline-flex items-center gap-2 text-xs font-bold text-[#102D50] hover:text-[#1769AA] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Event Details</span>
        </button>

        {/* Event Summary Strip */}
        <div className="rounded-2xl bg-[#102D50] text-white p-6 shadow-md space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="rounded-lg bg-[#B83232] px-2.5 py-1 text-xs font-bold">
              {event.category}
            </span>
            <span className="text-xs font-semibold text-[#F5EBDD] tabular-nums">
              {event.availableSeats > 0
                ? `${event.availableSeats} of ${event.capacity} seats available`
                : event.allowWaitlist
                ? "Event Full — Waitlist Registration Active"
                : "Capacity Full"}
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black">{event.title}</h1>
          <div className="flex flex-wrap gap-4 text-xs text-slate-200">
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5 text-[#ffc928]" />
              {event.eventDate} · {event.startTime} – {event.endTime}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-[#ffc928]" />
              {event.venue}
            </span>
          </div>
        </div>

        {/* Form Card */}
        {!event.isRegistrationOpen ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center space-y-3">
            <AlertCircle className="w-10 h-10 text-[#B83232] mx-auto" />
            <h2 className="text-lg font-black text-[#102D50]">Registration Closed</h2>
            <p className="text-sm text-slate-600">
              {event.registrationClosedReason || "Online registration for this event is currently closed."}
            </p>
            <button
              type="button"
              onClick={onBackToEvents}
              className="rounded-xl bg-[#102D50] text-white px-5 py-2.5 text-xs font-bold cursor-pointer"
            >
              Browse Open Events
            </button>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6"
          >
            <div>
              <h2 className="text-lg font-black text-[#102D50]">Participant Registration Form</h2>
              <p className="text-xs text-slate-600 mt-1">
                Complete your details below to receive your unique HI-TECH College registration number
                and digital QR event pass.
              </p>
            </div>

            {event.requiresApproval && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3.5 text-xs text-amber-900">
                <strong>Approval Notice:</strong> Registrations for this event undergo organizer review.
                You will receive a provisional confirmation now and final confirmation once approved.
              </div>
            )}

            {event.availableSeats === 0 && event.allowWaitlist && (
              <div className="rounded-xl bg-blue-50 border border-blue-200 p-3.5 text-xs text-blue-900 flex items-start gap-2">
                <Users className="w-4 h-4 shrink-0 mt-0.5 text-[#1769AA]" />
                <span>
                  All seats are currently reserved. Submitting this form will place you on the{" "}
                  <strong>Waitlist</strong>, and you will be notified automatically if a slot opens.
                </span>
              </div>
            )}

            {submitError && (
              <div
                role="alert"
                className="rounded-xl bg-red-50 border border-red-200 p-3.5 text-xs font-semibold text-red-800 flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{submitError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[#102D50] mb-1.5">
                  Full Name <span className="text-[#B83232]">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Samuel Mwangi"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#102D50] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#102D50] mb-1.5">
                  Email Address <span className="text-[#B83232]">*</span>
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@example.com"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#102D50] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#102D50] mb-1.5">
                  Phone Number <span className="text-[#B83232]">*</span>
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+254 712 345 678"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#102D50] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#102D50] mb-1.5">
                  Participant Category <span className="text-[#B83232]">*</span>
                </label>
                <select
                  value={participantCategory}
                  onChange={(e) => setParticipantCategory(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#102D50] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA]"
                >
                  {PARTICIPANT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#102D50] mb-1.5">
                  School / Organization / Company
                </label>
                <input
                  type="text"
                  value={organizationOrInstitution}
                  onChange={(e) => setOrganizationOrInstitution(e.target.value)}
                  placeholder="e.g. HI-TECH College or Safaricom PLC"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#102D50] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#102D50] mb-1.5">
                  Student or Staff Number{" "}
                  {(event.audienceRestriction === "STUDENTS_ONLY" ||
                    event.audienceRestriction === "STAFF_ONLY") && (
                    <span className="text-[#B83232]">* (Required)</span>
                  )}
                </label>
                <input
                  type="text"
                  required={
                    event.audienceRestriction === "STUDENTS_ONLY" ||
                    event.audienceRestriction === "STAFF_ONLY"
                  }
                  value={studentOrStaffNumber}
                  onChange={(e) => setStudentOrStaffNumber(e.target.value)}
                  placeholder="e.g. HCA/STU/2026/001 or HCA/STAFF/2026/001"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#102D50] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA]"
                />
              </div>

              {event.audienceRestriction === "INVITED_ONLY" && (
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-[#102D50] mb-1.5">
                    Invitation Code <span className="text-[#B83232]">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={invitationCode}
                    onChange={(e) => setInvitationCode(e.target.value)}
                    placeholder="HTE-INV-XXXX"
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#102D50] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA]"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-[#102D50] mb-1.5">
                  Preferred Attendance Mode
                </label>
                <select
                  value={attendanceMode}
                  disabled={event.mode !== "HYBRID"}
                  onChange={(e) => setAttendanceMode(e.target.value as "PHYSICAL" | "ONLINE")}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#102D50] disabled:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA]"
                >
                  {event.mode !== "ONLINE" && (
                    <option value="PHYSICAL">In-Person / On-Campus Attendance</option>
                  )}
                  {event.mode !== "PHYSICAL" && (
                    <option value="ONLINE">Online / Virtual Live Attendance</option>
                  )}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#102D50] mb-1.5">
                  Ticket Category
                </label>
                <select
                  value={ticketType}
                  onChange={(e) => setTicketType(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#102D50] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA]"
                >
                  <option value="General Admission">General Admission</option>
                  <option value="Student Ticket">Student Ticket</option>
                  <option value="Staff Ticket">Staff Ticket</option>
                  <option value="Exhibitor">Exhibitor</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#102D50] mb-1.5">
                  Special Requirements / Accessibility Needs
                </label>
                <input
                  type="text"
                  value={specialRequirements}
                  onChange={(e) => setSpecialRequirements(e.target.value)}
                  placeholder="Optional accessibility, seating or dietary note"
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#102D50] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA]"
                />
              </div>

              {event.isPaid && (
                <div className="sm:col-span-2 rounded-xl border border-amber-200 bg-amber-50/70 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <strong className="text-xs font-black text-[#102D50]">
                      Paid Event Fee Details
                    </strong>
                    <span className="font-mono text-xs font-extrabold text-[#B83232] tabular-nums">
                      Fee Due: {event.feeCurrency}{" "}
                      {(ticketType === "Student Ticket" && event.studentFeeAmount > 0
                        ? event.studentFeeAmount
                        : event.feeAmount
                      ).toLocaleString()}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-[#102D50] mb-1">
                        Payment Channel
                      </label>
                      <select
                        value={paymentMethod}
                        onChange={(e) => setPaymentMethod(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-[#102D50]"
                      >
                        <option value="MPESA">Lipa na M-Pesa Paybill</option>
                        <option value="BANK_TRANSFER">College Bank Deposit / EFT</option>
                        <option value="CASH_BURSAR">Pay at Finance Bursar Desk</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#102D50] mb-1">
                        Transaction Code / Reference (Optional)
                      </label>
                      <input
                        type="text"
                        value={paymentRef}
                        onChange={(e) => setPaymentRef(e.target.value)}
                        placeholder="e.g. MPESA-QJK82X or Pay at Bursar"
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-mono text-[#102D50]"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="rounded-xl bg-[#F4F7FB] border border-slate-200 p-4">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentAccepted}
                  onChange={(e) => setConsentAccepted(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded border-slate-300 text-[#1769AA]"
                />
                <span className="text-xs text-slate-700 leading-relaxed">
                  I confirm that the details submitted above are accurate and consent to HI-TECH
                  College processing this registration for event coordination, badge issuance, and
                  official event updates under institutional data protection standards.
                </span>
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>Protected digital pass with unique QR verification</span>
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center gap-2 rounded-xl bg-[#B83232] hover:bg-[#952424] disabled:opacity-60 text-white px-6 py-3 text-sm font-black shadow-sm transition-colors cursor-pointer"
              >
                <span>{submitting ? "Submitting Registration..." : "Confirm Registration"}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
```


---

## `src/website/events/EventsPage.tsx`

```tsx
import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Calendar,
  CalendarDays,
  CheckCircle2,
  Clock,
  Filter,
  Globe,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
  Ticket,
  Users,
  Video,
} from "lucide-react";
import { publicEventsApi, type PublicEventSummary } from "./eventsApi";
import { mapEventBannerPath } from "./eventBannerKeys";

interface EventsPageProps {
  initialFilter?: {
    dateFilter?: string;
    category?: string;
    mode?: string;
  };
  onSelectEvent: (slug: string) => void;
  onRegisterEvent: (eventId: string) => void;
  onLookupTicket?: (registrationId: string, token: string) => void;
  onOpenCalendar?: () => void;
  onOpenVerifyTicket?: () => void;
  resolveBannerUrl?: (url?: string | null, category?: string) => string | null;
}

const CATEGORIES = [
  "ALL",
  "Academic Summit",
  "Conference",
  "Workshop & Training",
  "Seminar",
  "Open Day",
  "Graduation",
  "Career Fair",
  "Competition",
  "Hackathon",
  "Webinar",
  "Alumni Event",
];

function formatDateReadable(dateStr: string): string {
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString("en-KE", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function getDateBadgeParts(dateStr: string): { month: string; day: string } {
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return { month: "EVT", day: "--" };
  return {
    month: parsed.toLocaleDateString("en-US", { month: "short" }).toUpperCase(),
    day: String(parsed.getDate()).padStart(2, "0"),
  };
}

export default function EventsPage({
  initialFilter,
  onSelectEvent,
  onRegisterEvent,
  onLookupTicket,
  onOpenCalendar,
  onOpenVerifyTicket,
  resolveBannerUrl,
}: EventsPageProps) {
  const resolveBanner = (url?: string | null, category?: string) =>
    resolveBannerUrl ? resolveBannerUrl(url, category) : mapEventBannerPath(url, category);
  const [events, setEvents] = useState<PublicEventSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [category, setCategory] = useState(initialFilter?.category || "ALL");
  const [dateFilter, setDateFilter] = useState(initialFilter?.dateFilter || "ALL");
  const [modeFilter, setModeFilter] = useState(initialFilter?.mode || "ALL");
  const [feeFilter, setFeeFilter] = useState("ALL");

  const [lookupOpen, setLookupOpen] = useState(false);
  const [lookupRegId, setLookupRegId] = useState("");
  const [lookupToken, setLookupToken] = useState("");

  useEffect(() => {
    if (initialFilter?.category) setCategory(initialFilter.category);
    if (initialFilter?.dateFilter) setDateFilter(initialFilter.dateFilter);
    if (initialFilter?.mode) setModeFilter(initialFilter.mode);
  }, [initialFilter?.category, initialFilter?.dateFilter, initialFilter?.mode]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    publicEventsApi
      .list()
      .then((rows) => {
        if (!cancelled) {
          setEvents(rows);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load college events.");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const featuredEvent = useMemo(
    () => events.find((e) => e.featured && !e.isPast && e.status !== "CANCELLED") ?? events[0],
    [events]
  );

  const todayEvents = useMemo(
    () => events.filter((e) => e.isToday && e.status !== "CANCELLED"),
    [events]
  );

  const filteredEvents = useMemo(() => {
    const q = search.trim().toLowerCase();
    return events.filter((ev) => {
      if (q) {
        const hay = `${ev.title} ${ev.shortDescription} ${ev.venue} ${ev.organisingDepartmentName} ${ev.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (category !== "ALL" && ev.category.toLowerCase() !== category.toLowerCase()) {
        return false;
      }
      if (modeFilter !== "ALL" && ev.mode !== modeFilter) {
        return false;
      }
      if (dateFilter === "TODAY" && !ev.isToday) return false;
      if (dateFilter === "UPCOMING" && (ev.isPast || ev.status === "COMPLETED")) return false;
      if (dateFilter === "PAST" && !ev.isPast && ev.status !== "COMPLETED") return false;
      if (feeFilter === "FREE" && ev.isPaid) return false;
      if (feeFilter === "PAID" && !ev.isPaid) return false;
      return true;
    });
  }, [events, search, category, modeFilter, dateFilter, feeFilter]);

  const clearFilters = () => {
    setSearch("");
    setCategory("ALL");
    setDateFilter("ALL");
    setModeFilter("ALL");
    setFeeFilter("ALL");
  };

  const featuredBannerSrc = featuredEvent
    ? resolveBanner(featuredEvent.bannerImageUrl, featuredEvent.category)
    : null;

  return (
    <div className="bg-[#F4F7FB] min-h-screen pb-16">
      {/* Institutional Hero Header */}
      <section className="relative bg-gradient-to-br from-[#102D50] via-[#153e6f] to-[#0b203a] text-white overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-5">
              <div className="inline-flex items-center gap-2 rounded-xl bg-white/10 border border-white/20 px-3.5 py-1.5 text-xs font-bold tracking-wide text-[#F5EBDD]">
                <Calendar className="w-4 h-4 text-[#ffc928]" />
                <span>HI-TECH College Academic &amp; Public Calendar</span>
              </div>
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight leading-tight">
                College Events, Summits &amp; Online Registration
              </h1>
              <p className="text-sm sm:text-base text-slate-200 max-w-2xl leading-relaxed">
                Explore upcoming technology summits, hands-on engineering workshops, open days,
                career clinics, and live KNEC/CDACC webinars. Reserve your seat online and receive an
                instant QR digital pass.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setDateFilter("UPCOMING")}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#B83232] hover:bg-[#9c2525] text-white px-5 py-3 text-sm font-bold shadow-sm transition-colors cursor-pointer"
                >
                  <span>Browse Upcoming Events</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                {onOpenCalendar && (
                  <button
                    type="button"
                    onClick={onOpenCalendar}
                    className="inline-flex items-center gap-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/25 text-white px-4 py-3 text-sm font-semibold transition-colors cursor-pointer"
                  >
                    <CalendarDays className="w-4 h-4 text-[#ffc928]" />
                    <span>Events Calendar</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setLookupOpen((prev) => !prev)}
                  className="inline-flex items-center gap-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/25 text-white px-4 py-3 text-sm font-semibold transition-colors cursor-pointer"
                >
                  <Ticket className="w-4 h-4 text-[#ffc928]" />
                  <span>Retrieve My Ticket</span>
                </button>
                {onOpenVerifyTicket && (
                  <button
                    type="button"
                    onClick={onOpenVerifyTicket}
                    className="inline-flex items-center gap-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/25 text-white px-4 py-3 text-sm font-semibold transition-colors cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4 text-emerald-300" />
                    <span>Verify Ticket / Certificate</span>
                  </button>
                )}
              </div>
            </div>

            {/* Featured Event Spotlight Card */}
            {featuredEvent && (
              <div className="lg:col-span-5">
                <div className="rounded-2xl bg-white text-[#102D50] shadow-xl border border-slate-200 overflow-hidden">
                  <div className="relative h-44 bg-[#102D50]">
                    {featuredBannerSrc ? (
                      <img
                        src={featuredBannerSrc}
                        alt={featuredEvent.title}
                        className="w-full h-full object-cover"
                      />
                    ) : null}
                    <div className="absolute inset-0 bg-gradient-to-t from-[#102D50]/90 via-[#102D50]/30 to-transparent" />
                    <div className="absolute top-3 left-3 flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-lg bg-[#B83232] text-white px-2.5 py-1 text-[11px] font-bold">
                        <Sparkles className="w-3 h-3" />
                        Featured Event
                      </span>
                      <span className="rounded-lg bg-white/95 text-[#102D50] px-2.5 py-1 text-[11px] font-bold">
                        {featuredEvent.isPaid
                          ? `${featuredEvent.feeCurrency} ${featuredEvent.feeAmount.toLocaleString()}`
                          : "Free Entry"}
                      </span>
                    </div>
                    <div className="absolute bottom-3 left-4 right-4 text-white">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#ffc928]">
                        {featuredEvent.category}
                      </p>
                      <h2 className="text-lg font-black leading-snug line-clamp-2">
                        {featuredEvent.title}
                      </h2>
                    </div>
                  </div>
                  <div className="p-4 space-y-3">
                    <div className="grid grid-cols-2 gap-2 text-xs text-slate-600">
                      <div className="flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-[#1769AA] shrink-0" />
                        <span>{formatDateReadable(featuredEvent.eventDate)}</span>
                      </div>
                      <div className="flex items-center gap-1.5 tabular-nums">
                        <Users className="w-3.5 h-3.5 text-[#1769AA] shrink-0" />
                        <span>{featuredEvent.availableSeats} seats left</span>
                      </div>
                      <div className="col-span-2 flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#B83232] shrink-0" />
                        <span className="truncate">{featuredEvent.venue}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => onSelectEvent(featuredEvent.slug)}
                        className="flex-1 rounded-xl border border-slate-200 hover:border-[#1769AA] px-3 py-2 text-xs font-bold text-[#102D50] transition-colors cursor-pointer"
                      >
                        Event Details
                      </button>
                      {featuredEvent.isRegistrationOpen && (
                        <button
                          type="button"
                          onClick={() => onRegisterEvent(featuredEvent.id)}
                          className="flex-1 rounded-xl bg-[#1769AA] hover:bg-[#102D50] text-white px-3 py-2 text-xs font-bold transition-colors cursor-pointer"
                        >
                          Register Now
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-5 space-y-8">
        {/* Optional Ticket Retrieval Bar */}
        {lookupOpen && (
          <section className="rounded-2xl bg-white border border-slate-200 shadow-sm p-5">
            <h2 className="text-sm font-black text-[#102D50] mb-2 flex items-center gap-2">
              <Ticket className="w-4 h-4 text-[#B83232]" />
              <span>Retrieve Saved Event Registration &amp; QR Pass</span>
            </h2>
            <p className="text-xs text-slate-600 mb-3">
              Enter your Registration Number (e.g. <span className="font-mono">HTE-EVT-2026-0001</span>)
              and your Ticket Access Token to view or cancel your pass.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (lookupRegId.trim() && lookupToken.trim()) {
                  onLookupTicket?.(lookupRegId.trim(), lookupToken.trim());
                }
              }}
              className="grid grid-cols-1 sm:grid-cols-3 gap-3"
            >
              <input
                type="text"
                required
                value={lookupRegId}
                onChange={(e) => setLookupRegId(e.target.value)}
                placeholder="Registration No (e.g. HTE-EVT-2026-0001)"
                className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#102D50] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA]"
              />
              <input
                type="text"
                required
                value={lookupToken}
                onChange={(e) => setLookupToken(e.target.value)}
                placeholder="Ticket Access Token (HTE-TKT-...)"
                className="rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-[#102D50] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA]"
              />
              <button
                type="submit"
                className="rounded-xl bg-[#102D50] hover:bg-[#1769AA] text-white px-4 py-2.5 text-sm font-bold transition-colors cursor-pointer"
              >
                Open My Digital Ticket
              </button>
            </form>
          </section>
        )}

        {/* Search & Filter Panel */}
        <section
          aria-label="Filter college events"
          className="rounded-2xl bg-white border border-slate-200 shadow-sm p-4 sm:p-5 space-y-4"
        >
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-4 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title, department, venue..."
                aria-label="Search events"
                className="w-full rounded-xl border border-slate-300 bg-slate-50 pl-10 pr-3.5 py-2.5 text-sm text-[#102D50] focus:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA]"
              />
            </div>

            <div className="md:col-span-3">
              <select
                aria-label="Filter by category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#102D50] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA]"
              >
                {CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat === "ALL" ? "All Event Categories" : cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3">
              <select
                aria-label="Filter by delivery mode"
                value={modeFilter}
                onChange={(e) => setModeFilter(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#102D50] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA]"
              >
                <option value="ALL">All Attendance Modes</option>
                <option value="PHYSICAL">On-Campus (Physical)</option>
                <option value="ONLINE">Online / Webinar</option>
                <option value="HYBRID">Hybrid (Campus + Live Stream)</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                aria-label="Filter by entry fee"
                value={feeFilter}
                onChange={(e) => setFeeFilter(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-[#102D50] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA]"
              >
                <option value="ALL">Free &amp; Paid</option>
                <option value="FREE">Free Only</option>
                <option value="PAID">Paid Workshops</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-slate-100">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 mr-1">
                <Filter className="w-3.5 h-3.5" />
                Timeframe:
              </span>
              {[
                { key: "ALL", label: "All Dates" },
                { key: "TODAY", label: `Happening Today (${todayEvents.length})` },
                { key: "UPCOMING", label: "Upcoming" },
                { key: "PAST", label: "Past Archive" },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setDateFilter(tab.key)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                    dateFilter === tab.key
                      ? "bg-[#102D50] text-white"
                      : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-3 text-xs text-slate-600 tabular-nums">
              <span>
                Showing <strong className="text-[#102D50]">{filteredEvents.length}</strong> event
                {filteredEvents.length === 1 ? "" : "s"}
              </span>
              {(search ||
                category !== "ALL" ||
                modeFilter !== "ALL" ||
                dateFilter !== "ALL" ||
                feeFilter !== "ALL") && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="text-[#B83232] font-bold hover:underline cursor-pointer"
                >
                  Reset Filters
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Happening Today Strip */}
        {todayEvents.length > 0 && dateFilter === "ALL" && (
          <section className="rounded-2xl bg-[#F5EBDD] border border-[#e3d2bc] p-5 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-[#B83232]" />
                <h2 className="text-base font-black text-[#102D50]">
                  Happening Today on Campus &amp; Online
                </h2>
              </div>
              <span className="text-xs font-bold text-[#102D50] tabular-nums">
                {todayEvents.length} Live Session{todayEvents.length === 1 ? "" : "s"}
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {todayEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="rounded-xl bg-white border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-sm"
                >
                  <div className="space-y-1">
                    <span className="inline-block rounded-lg bg-red-50 text-[#B83232] px-2 py-0.5 text-[11px] font-extrabold">
                      LIVE TODAY · {ev.startTime} – {ev.endTime}
                    </span>
                    <h3 className="text-sm font-black text-[#102D50]">{ev.title}</h3>
                    <p className="text-xs text-slate-600 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#1769AA] shrink-0" />
                      <span>{ev.venue}</span>
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onSelectEvent(ev.slug)}
                      className="rounded-xl border border-slate-200 hover:border-[#1769AA] px-3 py-2 text-xs font-bold text-[#102D50] cursor-pointer"
                    >
                      Details
                    </button>
                    {ev.isRegistrationOpen && (
                      <button
                        type="button"
                        onClick={() => onRegisterEvent(ev.id)}
                        className="rounded-xl bg-[#B83232] hover:bg-[#952424] text-white px-3.5 py-2 text-xs font-bold cursor-pointer"
                      >
                        Register
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Loading / Error / Grid */}
        {loading ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-12 text-center text-sm text-slate-600">
            Loading HI-TECH College events calendar...
          </div>
        ) : error ? (
          <div className="rounded-2xl bg-red-50 border border-red-200 p-6 text-center text-sm text-red-800">
            {error}
          </div>
        ) : filteredEvents.length === 0 ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-12 text-center space-y-3">
            <Calendar className="w-10 h-10 text-slate-400 mx-auto" />
            <h2 className="text-lg font-bold text-[#102D50]">No Matching Events Found</h2>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              Try clearing your search term or selecting another category or date filter.
            </p>
            <button
              type="button"
              onClick={clearFilters}
              className="rounded-xl bg-[#102D50] text-white px-4 py-2 text-xs font-bold cursor-pointer"
            >
              Show All Published Events
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredEvents.map((ev) => {
              const badge = getDateBadgeParts(ev.eventDate);
              return (
                <article
                  key={ev.id}
                  className="group rounded-2xl bg-white border border-slate-200 shadow-sm hover:shadow-md transition-shadow flex flex-col overflow-hidden"
                >
                  {/* Card Visual Banner */}
                  <div className="relative h-44 bg-[#102D50] overflow-hidden">
                    {(() => {
                      const cardBanner = resolveBanner(ev.bannerImageUrl, ev.category);
                      return cardBanner ? (
                        <img
                          src={cardBanner}
                          alt={ev.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-[#102D50] to-[#1769AA] flex items-center justify-center text-white/30">
                          <Calendar className="w-16 h-16" />
                        </div>
                      );
                    })()}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/15 to-transparent" />

                    {/* Date Box */}
                    <div className="absolute top-3 left-3 w-12 rounded-xl bg-white text-center shadow-md overflow-hidden">
                      <div className="bg-[#B83232] text-white text-[10px] font-black py-0.5 tracking-wider">
                        {badge.month}
                      </div>
                      <div className="text-base font-black text-[#102D50] py-1 tabular-nums">
                        {badge.day}
                      </div>
                    </div>

                    {/* Top Right Mode & Fee Badges */}
                    <div className="absolute top-3 right-3 flex flex-col items-end gap-1.5">
                      <span className="inline-flex items-center gap-1 rounded-lg bg-[#102D50]/90 text-white px-2.5 py-1 text-[11px] font-bold">
                        {ev.mode === "ONLINE" ? (
                          <Video className="w-3 h-3 text-[#ffc928]" />
                        ) : ev.mode === "HYBRID" ? (
                          <Globe className="w-3 h-3 text-[#ffc928]" />
                        ) : (
                          <MapPin className="w-3 h-3 text-[#ffc928]" />
                        )}
                        {ev.mode}
                      </span>
                      <span
                        className={`rounded-lg px-2.5 py-0.5 text-[11px] font-bold ${
                          ev.isPaid
                            ? "bg-amber-400 text-[#102D50]"
                            : "bg-emerald-600 text-white"
                        }`}
                      >
                        {ev.isPaid ? `${ev.feeCurrency} ${ev.feeAmount.toLocaleString()}` : "Free"}
                      </span>
                    </div>

                    <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-[11px] text-white font-semibold">
                      <span className="rounded-lg bg-black/45 px-2 py-0.5">{ev.category}</span>
                      {ev.status === "COMPLETED" || ev.isPast ? (
                        <span className="rounded-lg bg-slate-800/90 px-2 py-0.5">Completed</span>
                      ) : ev.isToday ? (
                        <span className="rounded-lg bg-[#B83232] px-2 py-0.5">Today</span>
                      ) : ev.availableSeats === 0 ? (
                        <span className="rounded-lg bg-amber-600 px-2 py-0.5">
                          {ev.allowWaitlist ? "Waitlist Open" : "Full"}
                        </span>
                      ) : (
                        <span className="rounded-lg bg-emerald-700/90 px-2 py-0.5 tabular-nums">
                          {ev.availableSeats} seats left
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Card Body */}
                  <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                    <div className="space-y-2.5">
                      <div className="text-[11px] font-bold text-[#1769AA] uppercase tracking-wide">
                        {ev.organisingDepartmentName}
                      </div>
                      <h3 className="text-base font-black text-[#102D50] leading-snug line-clamp-2">
                        <a
                          href={`/events/${ev.slug}`}
                          onClick={(e) => {
                            e.preventDefault();
                            onSelectEvent(ev.slug);
                          }}
                          className="hover:text-[#1769AA] transition-colors"
                        >
                          {ev.title}
                        </a>
                      </h3>
                      <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                        {ev.shortDescription}
                      </p>

                      <div className="pt-1 space-y-1.5 text-xs text-slate-600">
                        <div className="flex items-center gap-2">
                          <Clock className="w-3.5 h-3.5 text-[#1769AA] shrink-0" />
                          <span>
                            {formatDateReadable(ev.eventDate)} · {ev.startTime} – {ev.endTime}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          <MapPin className="w-3.5 h-3.5 text-[#B83232] shrink-0" />
                          <span className="truncate">{ev.venue}</span>
                        </div>
                        <div className="flex items-center gap-2 tabular-nums">
                          <Users className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                          <span>
                            {ev.registeredCount} / {ev.capacity} registered
                            {ev.requiresApproval ? " · Approval required" : ""}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => onSelectEvent(ev.slug)}
                        className="flex-1 rounded-xl border border-slate-300 hover:border-[#102D50] px-3 py-2.5 text-xs font-bold text-[#102D50] transition-colors cursor-pointer"
                      >
                        View Details
                      </button>
                      {ev.isRegistrationOpen ? (
                        <button
                          type="button"
                          onClick={() => onRegisterEvent(ev.id)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#102D50] hover:bg-[#B83232] text-white px-3 py-2.5 text-xs font-bold transition-colors cursor-pointer"
                        >
                          <span>
                            {ev.availableSeats === 0 && ev.allowWaitlist
                              ? "Join Waitlist"
                              : "Register Now"}
                          </span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 rounded-xl bg-slate-100 text-slate-500 px-3 py-2.5 text-xs font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {ev.status === "COMPLETED" || ev.isPast ? "Past Event" : "Closed"}
                        </span>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
```


---

## `src/website/events/GraduationPage.tsx`

```tsx
import React, { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  GraduationCap,
  MapPin,
  ShieldCheck,
  Ticket,
  Users,
  Video,
} from "lucide-react";
import {
  publicEventsApi,
  type EventScheduleItemRecord,
  type EventSpeakerRecord,
  type PublicEventSummary,
} from "./eventsApi";
import { mapEventBannerPath } from "./eventBannerKeys";

export interface GraduationPageProps {
  onBackToEvents: () => void;
  onRegisterEvent: (eventId: string) => void;
  onOpenCalendar: () => void;
  onOpenVerifyTicket: () => void;
  onOpenNews: () => void;
  resolveBannerUrl?: (url?: string | null, category?: string) => string | null;
}

const CLEARANCE_STEPS = [
  {
    step: "01",
    title: "Academic Registry Clearance",
    detail:
      "Verify that all core units, KNEC/CDACC/KASNEB modules, and industrial attachment logbooks are signed off.",
  },
  {
    step: "02",
    title: "Finance & Gown Clearance",
    detail:
      "Confirm zero semester fee balance and complete graduation & refundable academic regalia deposit in Student Portal.",
  },
  {
    step: "03",
    title: "Library & Labs Sign-Off",
    detail:
      "Return all borrowed textbooks, workshop tools, and access badges ahead of the graduation rehearsal week.",
  },
  {
    step: "04",
    title: "Graduand RSVP & Guest Gate Passes",
    detail:
      "Submit your official attendance RSVP to generate QR entry passes for yourself and two invited guests.",
  },
];

export default function GraduationPage({
  onBackToEvents,
  onRegisterEvent,
  onOpenCalendar,
  onOpenVerifyTicket,
  onOpenNews,
  resolveBannerUrl,
}: GraduationPageProps) {
  const [event, setEvent] = useState<PublicEventSummary | null>(null);
  const [schedules, setSchedules] = useState<EventScheduleItemRecord[]>([]);
  const [speakers, setSpeakers] = useState<EventSpeakerRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    publicEventsApi
      .getDetail("annual-graduation-ceremony-2026")
      .then((detail) => {
        if (!active) return;
        setEvent(detail);
        setSchedules(detail.schedules);
        setSpeakers(detail.speakers);
      })
      .catch(() => {
        // Fallback to searching Graduation category if slug changed in CMS
        publicEventsApi
          .list({ category: "Graduation" })
          .then((rows) => {
            if (active && rows.length > 0) {
              setEvent(rows[0]);
            }
          })
          .catch(() => {});
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const heroBanner = resolveBannerUrl
    ? resolveBannerUrl(event?.bannerImageUrl || "local:graduation", "Graduation")
    : mapEventBannerPath(event?.bannerImageUrl || "local:graduation", "Graduation");
  const ceremonyTitle =
    event?.title || "14th Annual Diploma & Certificate Graduation Ceremony";
  const ceremonyDate = event?.eventDate || "Upcoming Academic Congregation";
  const ceremonyVenue =
    event?.venue || "Nairobi Main Campus — Convocation Pavilion";

  return (
    <div className="min-h-screen bg-[#F7F3ED] text-slate-800 pb-16">
      {/* Top Institutional Convocation Hero */}
      <section className="relative bg-[#102D50] text-white border-b-4 border-[#B83232] overflow-hidden">
        {heroBanner && (
          <img
            src={heroBanner}
            alt="HI-TECH College Convocation & Graduation Campus"
            className="absolute inset-0 w-full h-full object-cover opacity-20"
          />
        )}
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={onBackToEvents}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 px-3.5 py-2 text-xs font-bold text-white transition cursor-pointer"
            >
              <ArrowLeft size={14} />
              <span>All News &amp; Events</span>
            </button>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onOpenNews}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 px-3 py-1.5 text-xs font-bold text-white hover:bg-white/10 cursor-pointer"
              >
                <span>News &amp; Bulletins</span>
              </button>
              <button
                type="button"
                onClick={onOpenCalendar}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 px-3 py-1.5 text-xs font-bold text-white hover:bg-white/10 cursor-pointer"
              >
                <Calendar size={14} />
                <span>Events Calendar</span>
              </button>
              <button
                type="button"
                onClick={onOpenVerifyTicket}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#E8B44A] hover:bg-[#f2c361] text-[#102D50] px-3.5 py-1.5 text-xs font-extrabold cursor-pointer"
              >
                <ShieldCheck size={14} />
                <span>Verify Certificate / Pass</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-8 space-y-4">
              <span className="inline-flex items-center gap-2 rounded-lg bg-[#B83232] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-white">
                <GraduationCap size={14} />
                <span>Official Academic Congregation</span>
              </span>
              <h1 className="text-3xl sm:text-5xl font-black tracking-tight leading-tight">
                {ceremonyTitle}
              </h1>
              <p className="text-sm sm:text-base text-slate-200 max-w-2xl leading-relaxed">
                {event?.fullDescription ||
                  "Celebrating graduating cohorts across ICT & Computing, Artificial Intelligence, Business Management, and Engineering & Technical Studies. Cleared graduands must confirm attendance to reserve academic regalia and guest gate passes."}
              </p>

              <div className="flex flex-wrap gap-4 pt-2 text-xs sm:text-sm font-medium text-blue-100">
                <span className="inline-flex items-center gap-1.5">
                  <Calendar size={15} className="text-[#E8B44A]" />
                  <span className="font-mono">{ceremonyDate}</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock size={15} className="text-[#E8B44A]" />
                  <span>
                    {event?.startTime || "08:00 AM"} – {event?.endTime || "01:30 PM"}
                  </span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <MapPin size={15} className="text-[#E8B44A]" />
                  <span>{ceremonyVenue}</span>
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                {event && (
                  <>
                    <button
                      type="button"
                      onClick={() => onRegisterEvent(event.id)}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#B83232] hover:bg-red-700 text-white px-5 py-3 text-sm font-extrabold shadow-lg transition cursor-pointer"
                    >
                      <Ticket size={16} />
                      <span>Graduand RSVP &amp; Regalia Pass</span>
                      <ArrowRight size={15} />
                    </button>
                    <a
                      href={`/api/public/events/${encodeURIComponent(event.slug)}/ics`}
                      className="inline-flex items-center gap-2 rounded-xl bg-white/10 hover:bg-white/20 text-white px-4 py-3 text-xs font-bold transition"
                    >
                      <Download size={15} />
                      <span>Add Ceremony (.ICS)</span>
                    </a>
                    {event.meetingUrl && (
                      <a
                        href={event.meetingUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-2 rounded-xl border border-white/25 hover:bg-white/10 text-white px-4 py-3 text-xs font-bold transition"
                      >
                        <Video size={15} />
                        <span>Ceremony Livestream</span>
                        <ExternalLink size={13} />
                      </a>
                    )}
                  </>
                )}
              </div>
            </div>

            <div className="lg:col-span-4 rounded-2xl bg-white/10 backdrop-blur-sm border border-white/20 p-5 space-y-3 text-xs">
              <h2 className="text-sm font-extrabold text-[#E8B44A] uppercase tracking-wider">
                Convocation Logistics
              </h2>
              <div className="space-y-2 text-slate-100">
                <p>
                  <strong className="block text-white">Eligibility</strong>
                  {event?.targetAudience ||
                    "Cleared Graduands, Parents & Invited Stakeholders"}
                </p>
                <p>
                  <strong className="block text-white">Verification Requirement</strong>
                  {event?.requirements ||
                    "Cleared graduands must enter their HCA/STU registration number for regalia allocation."}
                </p>
                <p>
                  <strong className="block text-white">Capacity &amp; Passes</strong>
                  {loading
                    ? "Loading live capacity..."
                    : event
                    ? `${event.registeredCount} / ${event.capacity} seats confirmed (${event.availableSeats} remaining)`
                    : "500 Convocation Pavilion seats"}
                </p>
                <p>
                  <strong className="block text-white">Registry Contact</strong>
                  {event?.contactEmail || "graduation@hitech.ac.ke"} ·{" "}
                  {event?.contactPhone || "+254 700 100 205"}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-10 space-y-10">
        {/* 4-Step Graduation Clearance & Regalia Checklist */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="text-2xl font-black text-[#102D50]">
                Graduation Clearance &amp; Regalia Checklist
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 mt-1">
                All candidates must complete departmental clearance prior to gown collection and rehearsal.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {CLEARANCE_STEPS.map((item) => (
              <div
                key={item.step}
                className="rounded-2xl bg-white border border-slate-200 p-5 shadow-xs space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-black text-[#B83232]">
                    STEP {item.step}
                  </span>
                  <CheckCircle2 size={16} className="text-emerald-600" />
                </div>
                <h3 className="text-sm font-extrabold text-[#102D50]">
                  {item.title}
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {item.detail}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Order of Ceremony & Academic Speakers */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <section className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 p-6 shadow-xs space-y-4">
            <h2 className="text-lg font-black text-[#102D50] flex items-center gap-2">
              <Clock size={18} className="text-[#1769AA]" />
              <span>Order of Ceremony &amp; Academic Procession</span>
            </h2>
            {schedules.length === 0 ? (
              <div className="space-y-2.5 text-xs">
                {[
                  {
                    time: "08:00 AM – 09:00 AM",
                    title: "Graduands Robing, Guest Arrival & Gate Pass Check-In",
                    loc: "Convocation Pavilion",
                  },
                  {
                    time: "09:15 AM – 10:15 AM",
                    title: "Academic Procession & Principal's Convocation Address",
                    loc: "Main Dais",
                  },
                  {
                    time: "10:15 AM – 12:30 PM",
                    title: "Conferment of Diplomas, Certificates & Excellence Awards",
                    loc: "Convocation Pavilion",
                  },
                  {
                    time: "12:30 PM – 01:30 PM",
                    title: "Alumni Induction, Photography & Light Refreshments",
                    loc: "Central Quadrangle",
                  },
                ].map((slot) => (
                  <div
                    key={slot.time}
                    className="rounded-xl border border-slate-100 bg-slate-50 p-3.5 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div>
                      <p className="font-mono font-bold text-[#1769AA]">{slot.time}</p>
                      <p className="font-bold text-[#102D50] text-sm">{slot.title}</p>
                    </div>
                    <span className="text-slate-500 font-semibold">{slot.loc}</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="space-y-2.5 text-xs">
                {schedules.map((sc) => (
                  <div
                    key={sc.id}
                    className="rounded-xl border border-slate-100 bg-slate-50 p-3.5 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div>
                      <p className="font-mono font-bold text-[#1769AA]">{sc.timeRange}</p>
                      <p className="font-bold text-[#102D50] text-sm">{sc.title}</p>
                      {sc.speakerName && (
                        <p className="text-slate-600 mt-0.5">{sc.speakerName}</p>
                      )}
                    </div>
                    <span className="text-slate-500 font-semibold">{sc.location}</span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="lg:col-span-5 rounded-2xl bg-white border border-slate-200 p-6 shadow-xs space-y-4">
            <h2 className="text-lg font-black text-[#102D50] flex items-center gap-2">
              <Award size={18} className="text-[#B83232]" />
              <span>Presiding Officers &amp; Speakers</span>
            </h2>
            {speakers.length === 0 ? (
              <div className="space-y-3 text-xs">
                <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                  <p className="font-bold text-sm text-[#102D50]">Dr. Samuel Karanja</p>
                  <p className="text-[#1769AA] font-semibold">
                    College Principal · Presiding Officer
                  </p>
                </div>
                <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                  <p className="font-bold text-sm text-[#102D50]">H. Oduor</p>
                  <p className="text-[#1769AA] font-semibold">
                    Academic Registrar · Presentation of Graduands
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-3 text-xs">
                {speakers.map((sp) => (
                  <div
                    key={sp.id}
                    className="rounded-xl border border-slate-100 bg-slate-50 p-4 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="font-bold text-sm text-[#102D50]">{sp.name}</p>
                      <span className="rounded-lg bg-blue-100 text-blue-900 px-2 py-0.5 text-[10px] font-bold">
                        {sp.speakerRole}
                      </span>
                    </div>
                    <p className="text-[#1769AA] font-semibold">
                      {sp.roleTitle} · {sp.organization}
                    </p>
                    {sp.bio && <p className="text-slate-600">{sp.bio}</p>}
                  </div>
                ))}
              </div>
            )}

            <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 space-y-2 text-xs">
              <p className="font-bold text-[#102D50] flex items-center gap-1.5">
                <Users size={15} className="text-[#1769AA]" />
                <span>Need Transcripts or Certificate Verification?</span>
              </p>
              <p className="text-slate-600">
                Employers and graduates can verify issued graduation passes and certificates in real time.
              </p>
              <button
                type="button"
                onClick={onOpenVerifyTicket}
                className="inline-flex items-center gap-1 font-extrabold text-[#1769AA] hover:underline cursor-pointer"
              >
                <span>Open Public Verification Desk</span>
                <ArrowRight size={13} />
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
```


---

## `src/website/events/PublicEventCalendarPage.tsx`

```tsx
import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  List,
  MapPin,
  ShieldCheck,
} from 'lucide-react';
import { publicEventsApi, type PublicEventSummary } from './eventsApi';

interface PublicEventCalendarPageProps {
  onSelectEvent: (slug: string) => void;
  onRegisterEvent: (eventId: string) => void;
  onBackToEvents: () => void;
  onOpenVerifyTicket?: () => void;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function toMonthKey(dateStr: string): string {
  return dateStr.slice(0, 7);
}

export default function PublicEventCalendarPage({
  onSelectEvent,
  onRegisterEvent,
  onBackToEvents,
  onOpenVerifyTicket,
}: PublicEventCalendarPageProps) {
  const [events, setEvents] = useState<PublicEventSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<'MONTH' | 'AGENDA'>('MONTH');
  const [campusFilter, setCampusFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');

  const [monthCursor, setMonthCursor] = useState<Date>(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    publicEventsApi
      .list()
      .then((rows) => {
        if (!cancelled) {
          setEvents(rows);
          const nextUpcoming = rows.find((r) => !r.isPast && r.status !== 'CANCELLED') ?? rows[0];
          if (nextUpcoming?.eventDate) {
            const parsed = new Date(`${nextUpcoming.eventDate}T00:00:00`);
            if (!Number.isNaN(parsed.getTime())) {
              setMonthCursor(new Date(parsed.getFullYear(), parsed.getMonth(), 1));
            }
          }
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const filteredEvents = useMemo(() => {
    return events.filter((ev) => {
      if (campusFilter !== 'ALL' && ev.campus !== campusFilter) return false;
      if (categoryFilter !== 'ALL' && ev.category !== categoryFilter) return false;
      return true;
    });
  }, [events, campusFilter, categoryFilter]);

  const campuses = useMemo(
    () => Array.from(new Set(events.map((e) => e.campus).filter(Boolean))),
    [events]
  );
  const categories = useMemo(
    () => Array.from(new Set(events.map((e) => e.category).filter(Boolean))),
    [events]
  );

  const currentYear = monthCursor.getFullYear();
  const currentMonth = monthCursor.getMonth();
  const activeMonthKey = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}`;

  const monthCells = useMemo(() => {
    const firstDay = new Date(currentYear, currentMonth, 1);
    const totalDays = new Date(currentYear, currentMonth + 1, 0).getDate();
    // Monday-indexed offset (0 = Mon ... 6 = Sun)
    const offset = (firstDay.getDay() + 6) % 7;
    const cells: Array<{ day: number | null; dateStr: string | null; items: PublicEventSummary[] }> =
      [];

    for (let i = 0; i < offset; i++) {
      cells.push({ day: null, dateStr: null, items: [] });
    }
    for (let day = 1; day <= totalDays; day++) {
      const dateStr = `${activeMonthKey}-${String(day).padStart(2, '0')}`;
      const items = filteredEvents.filter((e) => e.eventDate === dateStr);
      cells.push({ day, dateStr, items });
    }
    while (cells.length % 7 !== 0) {
      cells.push({ day: null, dateStr: null, items: [] });
    }
    return cells;
  }, [currentYear, currentMonth, activeMonthKey, filteredEvents]);

  const monthEvents = useMemo(
    () =>
      filteredEvents
        .filter((e) => toMonthKey(e.eventDate) === activeMonthKey)
        .sort((a, b) => a.eventDate.localeCompare(b.eventDate)),
    [filteredEvents, activeMonthKey]
  );

  const shiftMonth = (delta: number) => {
    setMonthCursor((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));
  };

  return (
    <div className="bg-[#F4F7FB] min-h-screen pb-16">
      {/* Institutional Banner */}
      <section className="bg-[#102D50] text-white py-10 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-2">
            <button
              type="button"
              onClick={onBackToEvents}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#F5EBDD] hover:text-white cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to All Events</span>
            </button>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
              HI-TECH College Interactive Events Calendar
            </h1>
            <p className="text-xs sm:text-sm text-slate-200 max-w-2xl">
              Browse scheduled summits, workshops, open days, webinars, and graduations by month or
              agenda list. Download any session to Outlook, Google, or Apple Calendar (.ics).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onOpenVerifyTicket && (
              <button
                type="button"
                onClick={onOpenVerifyTicket}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/25 px-4 py-2.5 text-xs font-bold text-white cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4 text-[#ffc928]" />
                <span>Verify Ticket / Certificate</span>
              </button>
            )}
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-5 space-y-6">
        {/* Controls Toolbar */}
        <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              aria-label="Previous month"
              className="rounded-xl border border-slate-200 p-2 hover:bg-slate-50 text-[#102D50] cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <h2 className="min-w-[170px] text-center text-sm sm:text-base font-black text-[#102D50]">
              {monthCursor.toLocaleDateString('en-KE', { month: 'long', year: 'numeric' })}
            </h2>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              aria-label="Next month"
              className="rounded-xl border border-slate-200 p-2 hover:bg-slate-50 text-[#102D50] cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <select
              aria-label="Filter by campus"
              value={campusFilter}
              onChange={(e) => setCampusFilter(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 font-semibold text-[#102D50]"
            >
              <option value="ALL">All Campuses</option>
              {campuses.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 font-semibold text-[#102D50]"
            >
              <option value="ALL">All Categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <div className="inline-flex rounded-xl border border-slate-200 p-0.5 bg-slate-50">
              <button
                type="button"
                onClick={() => setViewMode('MONTH')}
                className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 font-bold cursor-pointer ${
                  viewMode === 'MONTH' ? 'bg-[#102D50] text-white' : 'text-slate-600'
                }`}
              >
                <Calendar className="w-3.5 h-3.5" />
                <span>Month Grid</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('AGENDA')}
                className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 font-bold cursor-pointer ${
                  viewMode === 'AGENDA' ? 'bg-[#102D50] text-white' : 'text-slate-600'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                <span>Agenda</span>
              </button>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-12 text-center text-sm text-slate-600">
            Loading HI-TECH College monthly schedule...
          </div>
        ) : viewMode === 'MONTH' ? (
          <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
            <div className="grid grid-cols-7 bg-[#102D50] text-white text-center text-xs font-bold py-2.5">
              {WEEKDAYS.map((wd) => (
                <div key={wd}>{wd}</div>
              ))}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-7 divide-y sm:divide-y-0 sm:divide-x divide-slate-100">
              {monthCells.map((cell, idx) => (
                <div
                  key={cell.dateStr || `empty-${idx}`}
                  className={`min-h-[112px] p-2.5 border-b border-slate-100 ${
                    cell.day ? 'bg-white' : 'bg-slate-50/60 hidden sm:block'
                  }`}
                >
                  {cell.day && (
                    <>
                      <div className="font-mono text-xs font-bold text-slate-500 tabular-nums mb-1.5">
                        {cell.day}
                      </div>
                      <div className="space-y-1.5">
                        {cell.items.map((ev) => (
                          <button
                            key={ev.id}
                            type="button"
                            onClick={() => onSelectEvent(ev.slug)}
                            className="w-full text-left rounded-lg bg-[#F5EBDD] hover:bg-[#1769AA] hover:text-white text-[#102D50] px-2 py-1 text-[11px] font-bold transition-colors cursor-pointer"
                          >
                            <div className="truncate">{ev.title}</div>
                            <div className="text-[10px] opacity-80 font-mono">{ev.startTime}</div>
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {/* Agenda List (Shown directly in Agenda mode, and below Grid in Month mode) */}
        <section className="rounded-2xl bg-white border border-slate-200 shadow-sm p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-black text-[#102D50]">
              Events in {monthCursor.toLocaleDateString('en-KE', { month: 'long', year: 'numeric' })} (
              {monthEvents.length})
            </h3>
          </div>

          {monthEvents.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">
              No published events scheduled for this month under the selected filters. Use the arrows
              above to browse other months.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {monthEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="py-4 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                      <span className="font-mono text-[#B83232]">{ev.eventDate}</span>
                      <span className="text-[#1769AA]">{ev.category}</span>
                      <span className="text-slate-500">{ev.campus}</span>
                    </div>
                    <h4 className="text-sm font-black text-[#102D50]">{ev.title}</h4>
                    <div className="flex flex-wrap gap-3 text-xs text-slate-600">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-[#1769AA]" />
                        {ev.startTime} – {ev.endTime}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-[#B83232]" />
                        {ev.venue}
                      </span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <a
                      href={`/api/public/events/${encodeURIComponent(ev.slug)}/ics`}
                      download={`${ev.slug}.ics`}
                      className="inline-flex items-center gap-1 rounded-xl border border-slate-200 hover:border-[#102D50] px-3 py-2 text-xs font-bold text-[#102D50]"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>.ICS</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => onSelectEvent(ev.slug)}
                      className="rounded-xl border border-slate-300 hover:border-[#102D50] px-3 py-2 text-xs font-bold text-[#102D50] cursor-pointer"
                    >
                      Details
                    </button>
                    {ev.isRegistrationOpen && (
                      <button
                        type="button"
                        onClick={() => onRegisterEvent(ev.id)}
                        className="rounded-xl bg-[#B83232] hover:bg-[#952424] text-white px-3.5 py-2 text-xs font-bold cursor-pointer"
                      >
                        Register
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
```


---

## `src/website/events/PublicTicketVerifyPage.tsx`

```tsx
import React, { useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Award,
  Calendar,
  CheckCircle2,
  MapPin,
  Search,
  ShieldAlert,
  ShieldCheck,
  Ticket,
  XCircle,
} from 'lucide-react';
import {
  publicEventsApi,
  type TicketOrCertVerificationResult,
} from './eventsApi';

interface PublicTicketVerifyPageProps {
  initialCode?: string;
  onBackToEvents: () => void;
  onOpenCalendar?: () => void;
}

const SAMPLE_CODES = [
  { label: 'Ticket QR', code: 'HTE-QR-SUMMIT01' },
  { label: 'Registration No', code: 'HTE-EVT-2026-0001' },
  { label: 'Certificate No', code: 'HTE-CERT-2026-0001' },
  { label: 'Cert Verify Code', code: 'VRF-9142-CYBER' },
];

export default function PublicTicketVerifyPage({
  initialCode = '',
  onBackToEvents,
  onOpenCalendar,
}: PublicTicketVerifyPageProps) {
  const [codeInput, setCodeInput] = useState(initialCode);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<TicketOrCertVerificationResult | null>(null);

  const runVerification = async (targetCode: string) => {
    const clean = targetCode.trim();
    if (!clean) return;
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const data = await publicEventsApi.verifyTicketOrCertificate(clean);
      setResult(data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No matching HI-TECH College event ticket or certificate was found.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    runVerification(codeInput);
  };

  return (
    <div className="bg-[#F4F7FB] min-h-screen pb-16">
      <section className="bg-[#102D50] text-white py-10 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={onBackToEvents}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#F5EBDD] hover:text-white cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to All Events</span>
            </button>
            {onOpenCalendar && (
              <button
                type="button"
                onClick={onOpenCalendar}
                className="text-xs font-bold text-[#ffc928] hover:underline cursor-pointer"
              >
                Open Events Calendar
              </button>
            )}
          </div>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
            Public Event Ticket &amp; Certificate Verification
          </h1>
          <p className="text-xs sm:text-sm text-slate-200 max-w-2xl">
            Verify authenticity of HI-TECH College QR event passes, registration numbers, and issued
            attendance or completion certificates.
          </p>
        </div>
      </section>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 -mt-5 space-y-6">
        <section className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6 space-y-4">
          <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                value={codeInput}
                onChange={(e) => setCodeInput(e.target.value)}
                placeholder="Enter HTE-QR-..., HTE-EVT-..., HTE-CERT-... or VRF-..."
                aria-label="Ticket or certificate verification code"
                className="w-full rounded-xl border border-slate-300 pl-10 pr-4 py-3 text-sm font-mono text-[#102D50] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769AA]"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#B83232] hover:bg-[#952424] disabled:opacity-60 text-white px-6 py-3 text-sm font-black whitespace-nowrap cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{loading ? 'Verifying...' : 'Verify Record'}</span>
            </button>
          </form>

          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="font-semibold">Try verified sample code:</span>
            {SAMPLE_CODES.map((s) => (
              <button
                key={s.code}
                type="button"
                onClick={() => {
                  setCodeInput(s.code);
                  runVerification(s.code);
                }}
                className="rounded-lg bg-slate-100 hover:bg-[#F5EBDD] text-[#102D50] px-2.5 py-1 font-mono text-[11px] font-bold cursor-pointer"
              >
                {s.label}: {s.code}
              </button>
            ))}
          </div>
        </section>

        {error && (
          <div
            role="alert"
            className="rounded-2xl bg-red-50 border border-red-200 p-5 flex items-start gap-3 text-sm text-red-900"
          >
            <XCircle className="w-5 h-5 text-[#B83232] shrink-0 mt-0.5" />
            <div>
              <h2 className="font-black">Verification Failed</h2>
              <p className="text-xs mt-1">{error}</p>
            </div>
          </div>
        )}

        {result && (
          <article className="rounded-2xl bg-white border border-slate-200 shadow-md overflow-hidden">
            <div
              className={`px-6 py-5 text-white flex flex-wrap items-center justify-between gap-3 ${
                result.valid ? 'bg-emerald-700' : 'bg-[#B83232]'
              }`}
            >
              <div className="flex items-center gap-3">
                {result.kind === 'CERTIFICATE' ? (
                  <Award className="w-7 h-7 text-[#ffc928]" />
                ) : (
                  <Ticket className="w-7 h-7 text-[#ffc928]" />
                )}
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider opacity-90">
                    HI-TECH College Official {result.kind} Check
                  </p>
                  <h2 className="text-lg font-black">
                    {result.valid ? 'Authentic & Valid Record' : `Not Active (${result.status})`}
                  </h2>
                </div>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-xl bg-white/15 px-3 py-1.5 text-xs font-extrabold">
                {result.valid ? (
                  <CheckCircle2 className="w-4 h-4" />
                ) : (
                  <ShieldAlert className="w-4 h-4" />
                )}
                {result.status}
              </span>
            </div>

            <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-5 text-xs">
              <div>
                <span className="text-slate-500 block">Holder / Recipient Name</span>
                <strong className="text-base font-black text-[#102D50]">{result.holderName}</strong>
              </div>
              <div>
                <span className="text-slate-500 block">Event Title</span>
                <strong className="text-sm font-bold text-[#102D50]">{result.eventTitle}</strong>
              </div>

              <div className="flex items-center gap-2 text-slate-700">
                <Calendar className="w-4 h-4 text-[#1769AA] shrink-0" />
                <span>
                  {result.eventDate} {result.eventTime ? `· ${result.eventTime}` : ''}
                </span>
              </div>
              {result.eventVenue && (
                <div className="flex items-center gap-2 text-slate-700">
                  <MapPin className="w-4 h-4 text-[#B83232] shrink-0" />
                  <span>{result.eventVenue}</span>
                </div>
              )}

              {result.kind === 'TICKET' ? (
                <>
                  <div className="rounded-xl bg-[#F4F7FB] border border-slate-200 p-3.5 space-y-1">
                    <span className="text-slate-500 block">Registration &amp; QR Token</span>
                    <div className="font-mono font-bold text-[#102D50]">
                      {result.registrationNumber}
                    </div>
                    <div className="font-mono text-[#1769AA]">{result.qrToken}</div>
                  </div>
                  <div className="rounded-xl bg-[#F4F7FB] border border-slate-200 p-3.5 space-y-1">
                    <span className="text-slate-500 block">Attendance &amp; Ticket Class</span>
                    <div className="font-bold text-[#102D50]">
                      {result.ticketType} · {result.attendanceMode}
                    </div>
                    <div className="text-slate-600">
                      {result.checkedIn
                        ? `Checked In (${result.checkedInAt?.slice(0, 16).replace('T', ' ')})`
                        : 'Pending Desk Check-In'}
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="rounded-xl bg-[#F4F7FB] border border-slate-200 p-3.5 space-y-1">
                    <span className="text-slate-500 block">Certificate Number &amp; Code</span>
                    <div className="font-mono font-bold text-[#102D50]">
                      {result.certificateNumber}
                    </div>
                    <div className="font-mono text-[#1769AA]">{result.verificationCode}</div>
                  </div>
                  <div className="rounded-xl bg-[#F4F7FB] border border-slate-200 p-3.5 space-y-1">
                    <span className="text-slate-500 block">Award Category &amp; Authority</span>
                    <div className="font-bold text-[#102D50]">{result.certificateType}</div>
                    <div className="text-slate-600">
                      Issued {result.issuedAt?.slice(0, 10)} by {result.issuedByName}
                    </div>
                    {result.revokedReason && (
                      <div className="text-[#B83232] font-bold">Reason: {result.revokedReason}</div>
                    )}
                  </div>
                </>
              )}
            </div>
          </article>
        )}
      </div>
    </div>
  );
}
```


---

## `src/website/events/eventBannerKeys.ts`

```typescript
export const EVENT_BANNER_PRESETS = [
  { key: 'local:ai-symposium', label: 'Computing & AI Lab', path: '/src/assets/images/hitech_computing_lab_1794981896260.jpg' },
  { key: 'local:open-day', label: 'Main Campus Panoramic', path: '/src/assets/images/campus_hero_banner_1794587290452.jpg' },
  { key: 'local:graduation', label: 'HI-TECH Innovation Campus', path: '/src/assets/images/hitech_innovation_campus_1794981896251.jpg' },
  { key: 'local:cyber-clinic', label: 'Engineering & Robotics Lab', path: '/src/assets/images/dept_engineering_lab_1795068915130.jpg' },
  { key: 'local:alumni-evening', label: 'Business & Executive Seminar Hall', path: '/src/assets/images/dept_business_finance_1795068915149.jpg' },
  { key: 'local:assessment-webinar', label: 'Digital Library & Learning Centre', path: '/src/assets/images/student_library_promo_1794587291004.jpg' },
] as const;

const KEY_TO_PATH: Record<string, string> = {
  'local:ai-symposium': '/src/assets/images/hitech_computing_lab_1794981896260.jpg',
  'local:cyber-clinic': '/src/assets/images/dept_engineering_lab_1795068915130.jpg',
  'local:cloud-devops': '/src/assets/images/hitech_computing_lab_1794981896260.jpg',
  'local:assessment-webinar': '/src/assets/images/student_library_promo_1794587291004.jpg',
  'local:open-day': '/src/assets/images/campus_hero_banner_1794587290452.jpg',
  'local:graduation': '/src/assets/images/hitech_innovation_campus_1794981896251.jpg',
  'local:alumni-evening': '/src/assets/images/dept_business_finance_1795068915149.jpg',
  'local:robotics-expo': '/src/assets/images/dept_engineering_lab_1795068915130.jpg',
};

export function mapEventBannerPath(bannerUrl: string | null | undefined, category?: string): string | null {
  const raw = String(bannerUrl ?? '').trim();
  if (raw) {
    if (KEY_TO_PATH[raw]) return KEY_TO_PATH[raw];
    if (raw.startsWith('/src/assets/')) return raw;
    if (raw.startsWith('http://') || raw.startsWith('https://') || raw.startsWith('data:')) {
      return raw;
    }
  }
  const cat = String(category ?? '').toLowerCase();
  if (cat.includes('graduation')) return KEY_TO_PATH['local:graduation'];
  if (cat.includes('open day')) return KEY_TO_PATH['local:open-day'];
  if (cat.includes('workshop') || cat.includes('competition') || cat.includes('hackathon')) {
    return KEY_TO_PATH['local:cyber-clinic'];
  }
  if (cat.includes('webinar')) return KEY_TO_PATH['local:assessment-webinar'];
  return null;
}
```


---

## `src/website/events/eventsApi.ts`

```typescript
import type {
  CollegeEventRecord,
  EventAuditLogRecord,
  EventCertificateRecord,
  EventFeedbackRecord,
  EventInvitationRecord,
  EventInvitationStatus,
  EventMediaRecord,
  EventNotificationRecord,
  EventPaymentRecord,
  EventRegistrationRecord,
  EventScheduleItemRecord,
  EventSettingsRecord,
  EventSpeakerRecord,
  EventVenueConflict,
  EventVenueRecord,
  EventsDashboardKpis,
  EventsDashboardPayload,
  PublicEventDetail,
  PublicEventSummary,
  PublicRegistrationTicketView,
} from '../../../server/modules/events/events.types';

async function requestJson<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers ?? {}),
    },
    ...options,
  });
  const payload = (await res.json()) as { success: boolean; data?: T; error?: string };
  if (!res.ok || !payload.success) {
    throw new Error(payload.error || `Request failed (${res.status})`);
  }
  return payload.data as T;
}

const TICKET_TOKEN_STORAGE_KEY = 'hitech_event_ticket_tokens_v1';

export function saveEventTicketToken(registrationId: string, token: string): void {
  if (typeof window === 'undefined') return;
  try {
    const existing = JSON.parse(sessionStorage.getItem(TICKET_TOKEN_STORAGE_KEY) || '{}') as Record<
      string,
      string
    >;
    existing[registrationId] = token;
    sessionStorage.setItem(TICKET_TOKEN_STORAGE_KEY, JSON.stringify(existing));
  } catch {
    // Ignore storage unavailability
  }
}

export function getSavedEventTicketToken(registrationId: string): string | undefined {
  if (typeof window === 'undefined') return undefined;
  try {
    const existing = JSON.parse(sessionStorage.getItem(TICKET_TOKEN_STORAGE_KEY) || '{}') as Record<
      string,
      string
    >;
    return existing[registrationId];
  } catch {
    return undefined;
  }
}

export type {
  CollegeEventRecord,
  EventAuditLogRecord,
  EventCertificateRecord,
  EventFeedbackRecord,
  EventInvitationRecord,
  EventInvitationStatus,
  EventMediaRecord,
  EventNotificationRecord,
  EventPaymentRecord,
  EventRegistrationRecord,
  EventScheduleItemRecord,
  EventSettingsRecord,
  EventSpeakerRecord,
  EventVenueConflict,
  EventVenueRecord,
  EventsDashboardKpis,
  EventsDashboardPayload,
  PublicEventDetail,
  PublicEventSummary,
  PublicRegistrationTicketView,
};

export interface TicketOrCertVerificationResult {
  kind: 'TICKET' | 'CERTIFICATE';
  valid: boolean;
  status: string;
  holderName: string;
  eventTitle: string;
  eventDate: string;
  eventTime?: string;
  eventVenue?: string;
  eventStatus?: string;
  registrationNumber?: string;
  qrToken?: string;
  participantCategory?: string;
  ticketType?: string;
  attendanceMode?: string;
  checkedIn?: boolean;
  checkedInAt?: string | null;
  certificateNumber?: string;
  verificationCode?: string;
  certificateType?: string;
  issuedAt?: string;
  issuedByName?: string;
  revokedReason?: string | null;
}

export interface StudentPortalPassItem {
  id: string;
  registrationNumber: string;
  qrToken: string;
  status: string;
  ticketType: string;
  attendanceMode: string;
  checkedIn: boolean;
  checkedOut: boolean;
  certificateCode: string | null;
  certificateStatus: string | null;
  registeredAt: string;
  eventId: string;
  eventSlug: string;
  eventTitle: string;
  eventDate: string;
  startTime: string;
  endTime: string;
  venue: string;
  feedbackEnabled: boolean;
}

export const publicEventsApi = {
  list(params?: {
    search?: string;
    category?: string;
    mode?: string;
    dateFilter?: string;
    feeFilter?: string;
    campus?: string;
  }) {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.category && params.category !== 'ALL') qs.set('category', params.category);
    if (params?.mode && params.mode !== 'ALL') qs.set('mode', params.mode);
    if (params?.dateFilter && params.dateFilter !== 'ALL') qs.set('dateFilter', params.dateFilter);
    if (params?.feeFilter && params.feeFilter !== 'ALL') qs.set('feeFilter', params.feeFilter);
    if (params?.campus && params.campus !== 'ALL') qs.set('campus', params.campus);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return requestJson<PublicEventSummary[]>(`/api/public/events${suffix}`);
  },

  getDetail(slugOrId: string) {
    return requestJson<PublicEventDetail>(`/api/public/events/${encodeURIComponent(slugOrId)}`);
  },

  getAvailability(slugOrId: string) {
    return requestJson<{
      eventId: string;
      eventCode: string;
      slug: string;
      title: string;
      capacity: number;
      waitlistCapacity: number;
      registeredCount: number;
      waitlistCount: number;
      availableSeats: number;
      allowWaitlist: boolean;
      isRegistrationOpen: boolean;
      registrationClosedReason: string | null;
      isPaid: boolean;
      feeAmount: number;
      studentFeeAmount: number;
      feeCurrency: string;
      requiresApproval: boolean;
      audienceRestriction: string;
    }>(`/api/public/events/${encodeURIComponent(slugOrId)}/availability`);
  },

  register(
    eventId: string,
    payload: {
      fullName: string;
      email: string;
      phone: string;
      participantCategory: string;
      organizationOrInstitution?: string;
      studentOrStaffNumber?: string;
      attendanceMode: 'PHYSICAL' | 'ONLINE';
      ticketType?: string;
      paymentMethod?: string;
      paymentRef?: string;
      specialRequirements?: string;
      consentAccepted: boolean;
      invitationCode?: string;
    }
  ) {
    return requestJson<{
      registration: PublicRegistrationTicketView;
      lookupToken: string;
      message: string;
    }>(`/api/public/events/${encodeURIComponent(eventId)}/register`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getTicket(registrationId: string, token: string) {
    return requestJson<PublicRegistrationTicketView>(
      `/api/public/events/registration/${encodeURIComponent(registrationId)}?token=${encodeURIComponent(token)}`
    );
  },

  cancelTicket(registrationId: string, token: string, reason?: string) {
    return requestJson<{
      ticket: PublicRegistrationTicketView;
      promotedRegistrationNumber: string | null;
    }>(`/api/public/events/registration/${encodeURIComponent(registrationId)}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ token, reason }),
    });
  },

  verifyTicketOrCertificate(code: string) {
    return requestJson<TicketOrCertVerificationResult>(
      `/api/public/events/ticket/${encodeURIComponent(code.trim())}/verify`
    );
  },

  submitFeedback(
    eventIdOrSlug: string,
    payload: {
      respondentName?: string;
      registrationNumber?: string;
      isAnonymous?: boolean;
      overallRating: number;
      speakerRating: number;
      organisationRating: number;
      venueRating: number;
      recommendNps: number;
      comments?: string;
      futureTopicInterest?: string;
    }
  ) {
    return requestJson<EventFeedbackRecord>(
      `/api/public/events/${encodeURIComponent(eventIdOrSlug)}/feedback`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  },

  getStudentEventsAndPasses(identifier: string) {
    return requestJson<{
      upcomingEvents: PublicEventSummary[];
      myRegistrations: StudentPortalPassItem[];
    }>(`/api/public/events/student-passes?identifier=${encodeURIComponent(identifier)}`);
  },
};

export const staffEventsApi = {
  getDashboard() {
    return requestJson<EventsDashboardPayload>('/api/events/dashboard');
  },

  getEventDetail(eventId: string) {
    return requestJson<{
      event: PublicEventSummary;
      schedules: EventScheduleItemRecord[];
      speakers: EventSpeakerRecord[];
      registrations: Omit<EventRegistrationRecord, 'lookupTokenHash'>[];
      payments: EventPaymentRecord[];
      invitations: EventInvitationRecord[];
      feedback: EventFeedbackRecord[];
      feedbackSummary: { responseCount: number; averageRating: number; npsScore: number };
      certificates: EventCertificateRecord[];
      media: EventMediaRecord[];
      notifications: EventNotificationRecord[];
      auditLogs: EventAuditLogRecord[];
    }>(`/api/events/${encodeURIComponent(eventId)}`);
  },

  checkVenueConflict(params: {
    venueId?: string | null;
    venueName?: string;
    eventDate: string;
    startTime: string;
    endTime: string;
    excludeEventId?: string;
  }) {
    const qs = new URLSearchParams({
      eventDate: params.eventDate,
      startTime: params.startTime,
      endTime: params.endTime,
    });
    if (params.venueId) qs.set('venueId', params.venueId);
    if (params.venueName) qs.set('venueName', params.venueName);
    if (params.excludeEventId) qs.set('excludeEventId', params.excludeEventId);
    return requestJson<EventVenueConflict[]>(`/api/events/venues/conflict-check?${qs.toString()}`);
  },

  createEvent(
    payload: Partial<CollegeEventRecord> & {
      schedules?: Array<Partial<EventScheduleItemRecord>>;
      speakers?: Array<Partial<EventSpeakerRecord>>;
      submitForApproval?: boolean;
      ignoreVenueConflict?: boolean;
    }
  ) {
    return requestJson<CollegeEventRecord>('/api/events', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateEvent(
    eventId: string,
    payload: Partial<CollegeEventRecord> & {
      schedules?: Array<Partial<EventScheduleItemRecord>>;
      speakers?: Array<Partial<EventSpeakerRecord>>;
    }
  ) {
    return requestJson<CollegeEventRecord>(`/api/events/${encodeURIComponent(eventId)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  duplicateEvent(eventId: string) {
    return requestJson<CollegeEventRecord>(`/api/events/${encodeURIComponent(eventId)}/duplicate`, {
      method: 'POST',
    });
  },

  archiveOrDeleteEvent(eventId: string, hardDelete = false) {
    return requestJson<{ archived: boolean; deleted: boolean }>(
      `/api/events/${encodeURIComponent(eventId)}${hardDelete ? '?hard=true' : ''}`,
      { method: 'DELETE' }
    );
  },

  saveSchedules(eventId: string, items: Array<Partial<EventScheduleItemRecord>>) {
    return requestJson<EventScheduleItemRecord[]>(
      `/api/events/${encodeURIComponent(eventId)}/schedules`,
      {
        method: 'PUT',
        body: JSON.stringify({ items }),
      }
    );
  },

  saveSpeakers(eventId: string, items: Array<Partial<EventSpeakerRecord>>) {
    return requestJson<EventSpeakerRecord[]>(
      `/api/events/${encodeURIComponent(eventId)}/speakers`,
      {
        method: 'PUT',
        body: JSON.stringify({ items }),
      }
    );
  },

  submitEvent(eventId: string) {
    return requestJson<CollegeEventRecord>(
      `/api/events/${encodeURIComponent(eventId)}/submit`,
      { method: 'POST' }
    );
  },

  approveEvent(eventId: string) {
    return requestJson<CollegeEventRecord>(
      `/api/events/${encodeURIComponent(eventId)}/approve`,
      { method: 'POST' }
    );
  },

  publishEvent(eventId: string) {
    return requestJson<CollegeEventRecord>(
      `/api/events/${encodeURIComponent(eventId)}/publish`,
      { method: 'POST' }
    );
  },

  cancelEvent(eventId: string, reason: string) {
    return requestJson<CollegeEventRecord>(
      `/api/events/${encodeURIComponent(eventId)}/cancel`,
      { method: 'POST', body: JSON.stringify({ reason }) }
    );
  },

  addStaffRegistration(
    eventId: string,
    payload: {
      fullName: string;
      email: string;
      phone: string;
      participantCategory?: string;
      organizationOrInstitution?: string;
      studentOrStaffNumber?: string;
      attendanceMode?: string;
      ticketType?: string;
      organiserNotes?: string;
      autoConfirm?: boolean;
    }
  ) {
    return requestJson<{
      registration: Omit<EventRegistrationRecord, 'lookupTokenHash'>;
      lookupToken: string;
    }>(`/api/events/${encodeURIComponent(eventId)}/registrations`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  bulkRegisterParticipants(
    eventId: string,
    rows: Array<{
      fullName: string;
      email: string;
      phone?: string;
      participantCategory?: string;
      ticketType?: string;
      studentOrStaffNumber?: string;
    }>
  ) {
    return requestJson<{
      addedCount: number;
      addedRegistrationNumbers: string[];
      skipped: Array<{ email: string; reason: string }>;
    }>(`/api/events/${encodeURIComponent(eventId)}/registrations/bulk`, {
      method: 'POST',
      body: JSON.stringify({ rows }),
    });
  },

  updateRegistrationNotes(regId: string, payload: { organiserNotes?: string; ticketType?: string }) {
    return requestJson<Omit<EventRegistrationRecord, 'lookupTokenHash'>>(
      `/api/events/registrations/${encodeURIComponent(regId)}/notes`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    );
  },

  updateRegistrationStatus(
    regId: string,
    action: 'APPROVE' | 'REJECT' | 'CANCEL',
    note?: string
  ) {
    return requestJson<Omit<EventRegistrationRecord, 'lookupTokenHash'>>(
      `/api/events/registrations/${encodeURIComponent(regId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ action, note }),
      }
    );
  },

  promoteWaitlisted(regId: string) {
    return requestJson<Omit<EventRegistrationRecord, 'lookupTokenHash'>>(
      `/api/events/registrations/${encodeURIComponent(regId)}/promote`,
      { method: 'POST' }
    );
  },

  checkIn(payload: {
    qrToken?: string;
    registrationNumber?: string;
    registrationId?: string;
    eventId?: string;
  }) {
    return requestJson<{
      registration: Omit<EventRegistrationRecord, 'lookupTokenHash'>;
      eventTitle: string;
      checkedInCount: number;
    }>('/api/events/check-in', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  checkOut(payload: {
    qrToken?: string;
    registrationNumber?: string;
    registrationId?: string;
    eventId?: string;
  }) {
    return requestJson<{ registration: Omit<EventRegistrationRecord, 'lookupTokenHash'> }>(
      '/api/events/check-out',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  },

  listVenues() {
    return requestJson<EventVenueRecord[]>('/api/events/venues');
  },

  createVenue(payload: Partial<EventVenueRecord>) {
    return requestJson<EventVenueRecord>('/api/events/venues', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateVenue(venueId: string, payload: Partial<EventVenueRecord>) {
    return requestJson<EventVenueRecord>(`/api/events/venues/${encodeURIComponent(venueId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  listEventPayments(eventId: string) {
    return requestJson<EventPaymentRecord[]>(`/api/events/${encodeURIComponent(eventId)}/payments`);
  },

  verifyPayment(paymentId: string, transactionRef?: string) {
    return requestJson<EventPaymentRecord>(
      `/api/events/payments/${encodeURIComponent(paymentId)}/verify`,
      {
        method: 'POST',
        body: JSON.stringify({ transactionRef }),
      }
    );
  },

  refundPayment(paymentId: string, reason?: string) {
    return requestJson<EventPaymentRecord>(
      `/api/events/payments/${encodeURIComponent(paymentId)}/refund`,
      {
        method: 'POST',
        body: JSON.stringify({ reason }),
      }
    );
  },

  listInvitations(eventId: string) {
    return requestJson<EventInvitationRecord[]>(`/api/events/${encodeURIComponent(eventId)}/invitations`);
  },

  createInvitation(
    eventId: string,
    payload: {
      inviteeName: string;
      inviteeEmail: string;
      inviteePhone?: string;
      groupName?: string;
    }
  ) {
    return requestJson<EventInvitationRecord>(
      `/api/events/${encodeURIComponent(eventId)}/invitations`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  },

  updateInvitationStatus(invId: string, status: EventInvitationStatus) {
    return requestJson<EventInvitationRecord>(`/api/events/invitations/${encodeURIComponent(invId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  },

  listCertificates(eventId: string) {
    return requestJson<EventCertificateRecord[]>(
      `/api/events/${encodeURIComponent(eventId)}/certificates`
    );
  },

  generateCertificates(eventId: string, onlyCheckedIn = true) {
    return requestJson<{ issuedCount: number; certificates: EventCertificateRecord[] }>(
      `/api/events/${encodeURIComponent(eventId)}/certificates/generate`,
      {
        method: 'POST',
        body: JSON.stringify({ onlyCheckedIn }),
      }
    );
  },

  revokeCertificate(certId: string, reason: string) {
    return requestJson<EventCertificateRecord>(
      `/api/events/certificates/${encodeURIComponent(certId)}/revoke`,
      {
        method: 'POST',
        body: JSON.stringify({ reason }),
      }
    );
  },

  listMedia(eventId: string) {
    return requestJson<EventMediaRecord[]>(`/api/events/${encodeURIComponent(eventId)}/media`);
  },

  createMedia(eventId: string, payload: Partial<EventMediaRecord>) {
    return requestJson<EventMediaRecord>(`/api/events/${encodeURIComponent(eventId)}/media`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateMedia(mediaId: string, payload: Partial<EventMediaRecord>) {
    return requestJson<EventMediaRecord>(`/api/events/media/${encodeURIComponent(mediaId)}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  getSettings() {
    return requestJson<EventSettingsRecord>('/api/events/settings');
  },

  updateSettings(payload: Partial<EventSettingsRecord>) {
    return requestJson<EventSettingsRecord>('/api/events/settings', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  getReportsSummary() {
    return requestJson<{
      kpis: EventsDashboardKpis;
      categoryBreakdown: Array<{ category: string; eventCount: number; registrations: number }>;
      eventPerformance: Array<{
        eventId: string;
        eventCode: string;
        title: string;
        category: string;
        eventDate: string;
        campus: string;
        status: string;
        capacity: number;
        registeredCount: number;
        waitlistCount: number;
        checkedInCount: number;
        occupancyPct: number;
        attendanceRatePct: number;
        revenueKes: number;
        feedbackCount: number;
        averageRating: number;
      }>;
      totalFeedbackCount: number;
      totalCertificatesIssued: number;
    }>('/api/events/reports/summary');
  },

  sendAnnouncement(
    eventId: string,
    payload: { subject: string; message: string; audience: 'CONFIRMED' | 'WAITLISTED' | 'ALL' }
  ) {
    return requestJson<{ sentCount: number }>(
      `/api/events/${encodeURIComponent(eventId)}/notifications`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  },
};
```


---

## `src/website/pages/About.tsx`

```tsx
import React from "react";
import {
  GraduationCap,
  ShieldCheck,
  Award,
  Users,
  Target,
  Eye,
  CheckCircle2,
  Building2,
  MapPin,
  Clock,
  Sparkles,
} from "lucide-react";
import { COLLEGE_INFO } from "../../data/college";

interface AboutProps {
  onNavigate: (page: string) => void;
  onOpenPortalModal: () => void;
}

export default function About({ onNavigate, onOpenPortalModal }: AboutProps) {
  const leadershipTeam = [
    {
      name: "Eng. Dr. Kenneth Mwangi, PhD",
      role: "College Principal & Chief Executive Officer",
      qualifications: "PhD Computer Systems Engineering, MSc Software Engineering, B.Ed Tech (Hons)",
      bio: "Over 20 years leading technical tertiary education in East Africa, championing national TVET competency curriculum frameworks."
    },
    {
      name: "Dr. Grace Nyambura, EdD",
      role: "Deputy Principal - Academic & Student Affairs",
      qualifications: "EdD Curriculum Development, MSc Information Science, B.Sc Computing",
      bio: "Pioneered the integration of TVET CDACC assessment rubrics and digital examination workflows."
    },
    {
      name: "CPA Patrick Kiprono",
      role: "Registrar of Academic Operations",
      qualifications: "CPA(K), MBA Strategic Management, B.Com Accounting",
      bio: "Oversees central student registration, automated transcripts, official graduation clearance, and examination security."
    },
    {
      name: "Eng. Samuel Oduor",
      role: "Dean, School of Computing & Informatics",
      qualifications: "MSc Cybersecurity, B.Sc Electrical & Electronics, Cisco Certified CCAI",
      bio: "Directs 38+ computer laboratories, cloud infrastructure, and enterprise AI engineering tracks."
    }
  ];

  return (
    <div className="space-y-16 pb-16">
      {/* Page Header */}
      <div className="bg-[#0f274a] text-white py-14 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto space-y-4 text-center sm:text-left">
          <div className="inline-flex items-center gap-2 bg-blue-900/60 border border-blue-700/60 text-blue-200 px-3 py-1 rounded-full text-xs font-semibold">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>Established 2012 • TVETA Registered TVETA/PUBLIC/0291/2026</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            About HI-TECH College of Technology & Applied Sciences
          </h1>
          <p className="text-slate-300 text-sm sm:text-base max-w-3xl leading-relaxed">
            A premier Kenyan technical institution committed to nurturing competent, ethical, and innovation-driven professionals equipped for the digital economy.
          </p>
        </div>
      </div>

      {/* Mission, Vision & Core Values */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-3">
            <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-800 flex items-center justify-center font-bold">
              <Eye className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-bold text-slate-900">Our Vision</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              To be the leading centre of excellence in practical technology, applied sciences, and entrepreneurial TVET training in Africa.
            </p>
          </div>

          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-3">
            <div className="w-10 h-10 rounded-lg bg-red-50 text-red-600 flex items-center justify-center font-bold">
              <Target className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-bold text-slate-900">Our Mission</h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              To empower students with industry-relevant technical competencies, ethical leadership, and creative innovation through world-class practical learning facilities.
            </p>
          </div>

          <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
              <Award className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-bold text-slate-900">Core Values</h3>
            <ul className="text-xs text-slate-600 space-y-1.5">
              <li className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                <span>Excellence & Academic Rigour</span>
              </li>
              <li className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                <span>Innovation & Hands-On Problem Solving</span>
              </li>
              <li className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                <span>Integrity & Professional Ethics</span>
              </li>
              <li className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                <span>Inclusivity & Student Success</span>
              </li>
            </ul>
          </div>
        </div>
      </div>

      {/* Official Accreditations */}
      <div className="bg-slate-100 py-12 border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
          <div className="text-center max-w-2xl mx-auto">
            <h2 className="text-2xl font-bold text-slate-900">Accreditations & Examination Bodies</h2>
            <p className="text-xs text-slate-600 mt-1">
              All academic programmes conform to national statutory frameworks and examination boards.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-4 rounded-lg border border-slate-200 text-center space-y-2">
              <span className="font-extrabold text-blue-900 text-sm">TVETA KENYA</span>
              <p className="text-[11px] text-slate-600">
                Registered under the TVET Act No. 29 of 2013 (Reg No: TVETA/ACC/0482/2026).
              </p>
            </div>
            <div className="bg-white p-4 rounded-lg border border-slate-200 text-center space-y-2">
              <span className="font-extrabold text-blue-900 text-sm">TVET CDACC</span>
              <p className="text-[11px] text-slate-600">
                Approved Competency-Based Assessment & Certification Centre for ICT Level 5 & 6.
              </p>
            </div>
            <div className="bg-white p-4 rounded-lg border border-slate-200 text-center space-y-2">
              <span className="font-extrabold text-blue-900 text-sm">KNEC</span>
              <p className="text-[11px] text-slate-600">
                National Examination Centre (Code 2040182) for Business and Technical Diplomas.
              </p>
            </div>
            <div className="bg-white p-4 rounded-lg border border-slate-200 text-center space-y-2">
              <span className="font-extrabold text-blue-900 text-sm">KASNEB</span>
              <p className="text-[11px] text-slate-600">
                Accredited Tuition and Computer-Based Examination Centre for CPA and ATD.
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* College Leadership */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-[#d92332]">
            Academic Governance
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            Executive Leadership & Faculty Heads
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {leadershipTeam.map((leader, idx) => (
            <div key={idx} className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-2.5">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-full bg-blue-100 text-[#153b70] flex items-center justify-center font-bold text-sm">
                  {leader.name.split(" ")[1]?.[0] || "H"}
                </div>
                <div>
                  <h4 className="font-bold text-sm text-slate-900">{leader.name}</h4>
                  <div className="text-xs font-semibold text-blue-700">{leader.role}</div>
                </div>
              </div>
              <div className="text-[11px] font-mono text-slate-500">{leader.qualifications}</div>
              <p className="text-xs text-slate-600 leading-relaxed pt-1">{leader.bio}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Campus Locations */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-[#d92332]">
            Physical Presence
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            Our Campuses Across Kenya
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {COLLEGE_INFO.campuses.map((campus, idx) => (
            <div key={idx} className="bg-white p-5 rounded-xl border border-slate-200 space-y-2">
              <span className="text-[10px] font-bold text-blue-700 uppercase bg-blue-50 px-2 py-0.5 rounded">
                {campus.type}
              </span>
              <h3 className="font-bold text-sm text-slate-900">{campus.name}</h3>
              <p className="text-xs text-slate-600">{campus.address}</p>
              <div className="text-[11px] text-slate-500 pt-1 font-mono">{campus.phone}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
```


---

## `src/website/pages/Academics.tsx`

```tsx
import React, { useState, useMemo, useEffect } from "react";
import CourseCard from "../components/CourseCard";
import { COURSES_CATALOGUE } from "../../data/college";
import { CourseProgramme } from "../../types";
import { Search, Filter, BookOpen, Layers, Award, Sparkles } from "lucide-react";

interface AcademicsProps {
  initialDepartment?: string;
  initialLevel?: string;
  onSelectCourse: (course: CourseProgramme) => void;
  onApplyCourse: (course: CourseProgramme) => void;
}

export default function Academics({
  initialDepartment,
  initialLevel,
  onSelectCourse,
  onApplyCourse,
}: AcademicsProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedDepartment, setSelectedDepartment] = useState(initialDepartment ?? "ALL");
  const [selectedLevel, setSelectedLevel] = useState(initialLevel ?? "ALL");

  useEffect(() => {
    setSelectedDepartment(initialDepartment ?? "ALL");
  }, [initialDepartment]);

  useEffect(() => {
    setSelectedLevel(initialLevel ?? "ALL");
  }, [initialLevel]);

  const departments = [
    { id: "ALL", label: "All Departments" },
    { id: "School of Computing & Informatics", label: "Computing & IT" },
    { id: "School of Business Studies", label: "Business & Management" },
    { id: "School of Engineering", label: "Engineering" },
  ];

  const levels = ["ALL", "Diploma", "Certificate", "Professional", "Short Course"];

  const filteredCourses = useMemo(() => {
    return COURSES_CATALOGUE.filter((course) => {
      const matchesSearch =
        course.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        course.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
        course.overview.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesDept =
        selectedDepartment === "ALL" || course.department === selectedDepartment;

      const matchesLevel =
        selectedLevel === "ALL" || course.level === selectedLevel;

      return matchesSearch && matchesDept && matchesLevel;
    });
  }, [searchQuery, selectedDepartment, selectedLevel]);

  return (
    <div className="space-y-12 pb-16">
      {/* Header Banner */}
      <div className="bg-[#0f274a] text-white py-12 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-1.5 bg-blue-900/60 border border-blue-700/60 text-blue-200 px-3 py-1 rounded-full text-xs font-semibold">
            <BookOpen className="w-3.5 h-3.5 text-amber-300" />
            <span>TVET CDACC, KNEC & KASNEB Approved Curriculum</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            Academic Programmes & Courses
          </h1>
          <p className="text-slate-300 text-sm max-w-2xl leading-relaxed">
            Browse our comprehensive catalog of industry-driven diploma, certificate, and professional courses. Designed to equip you with real-world technical competence.
          </p>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            {/* Search Input */}
            <div className="md:col-span-6 relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search courses by name or code (e.g. DICT, AI, CPA)..."
                className="w-full pl-10 pr-4 py-2.5 text-xs rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {/* Department Filter */}
            <div className="md:col-span-3">
              <select
                value={selectedDepartment}
                onChange={(e) => setSelectedDepartment(e.target.value)}
                className="w-full py-2.5 px-3 text-xs rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white font-medium text-slate-700"
              >
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Level Filter */}
            <div className="md:col-span-3">
              <select
                value={selectedLevel}
                onChange={(e) => setSelectedLevel(e.target.value)}
                className="w-full py-2.5 px-3 text-xs rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white font-medium text-slate-700"
              >
                {levels.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl === "ALL" ? "All Levels" : lvl}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Filter Pills */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 text-xs text-slate-500">
            <div>
              Showing <strong className="text-slate-900">{filteredCourses.length}</strong> available courses
            </div>
            {(searchQuery || selectedDepartment !== "ALL" || selectedLevel !== "ALL") && (
              <button
                onClick={() => {
                  setSearchQuery("");
                  setSelectedDepartment("ALL");
                  setSelectedLevel("ALL");
                }}
                className="text-xs text-red-600 hover:underline font-semibold"
              >
                Reset Filters
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Courses Catalog Grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        {filteredCourses.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredCourses.map((course) => (
              <CourseCard
                key={course.id}
                course={course}
                onSelect={onSelectCourse}
                onApply={onApplyCourse}
              />
            ))}
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center max-w-lg mx-auto space-y-3">
            <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
              <BookOpen className="w-6 h-6" />
            </div>
            <h3 className="font-bold text-slate-800 text-sm">No courses matched your search</h3>
            <p className="text-xs text-slate-500">
              Try adjusting your search query or reset the category filters to view all available programmes.
            </p>
            <button
              onClick={() => {
                setSearchQuery("");
                setSelectedDepartment("ALL");
                setSelectedLevel("ALL");
              }}
              className="text-xs font-bold text-[#153b70] hover:underline"
            >
              Reset Filters
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
```


---

## `src/website/pages/Admissions.tsx`

```tsx
import React from "react";
import {
  GraduationCap,
  Calendar,
  CheckCircle2,
  FileText,
  CreditCard,
  ArrowRight,
  ShieldCheck,
  HelpCircle,
  Download,
} from "lucide-react";
import { COLLEGE_INFO } from "../../data/college";

interface AdmissionsProps {
  onNavigate: (page: string) => void;
  onOpenPortalModal: () => void;
}

export default function Admissions({ onNavigate, onOpenPortalModal }: AdmissionsProps) {
  const steps = [
    {
      num: "01",
      title: "Select Course & Check Requirements",
      description: "Review academic programmes to ensure you meet the minimum entry requirements (KCSE C- for Diploma, D for Certificate)."
    },
    {
      num: "02",
      title: "Submit Online Application",
      description: "Complete the online application form or visit any campus admissions office with copies of your KCSE result slip and National ID."
    },
    {
      num: "03",
      title: "Receive Admission Letter & Reg No",
      description: "The Admissions Office generates your official letter of admission containing your unique institutional registration number (HCA/STU/2026/001)."
    },
    {
      num: "04",
      title: "Activate Student Portal & Register Units",
      description: "Log into the Student Portal with your new registration number, pay initial fees via M-Pesa STK, and pick your semester units."
    }
  ];

  const requirementsList = [
    {
      level: "Diploma Programmes (TVET CDACC / KNEC)",
      grades: "KCSE Mean Grade C- (Minus) or relevant Level 5 Certificate",
      duration: "2 - 2.5 Years",
      examBody: "TVET CDACC / KNEC"
    },
    {
      level: "Certificate Programmes (TVET CDACC / KNEC)",
      grades: "KCSE Mean Grade D (Plain) or D- (Minus)",
      duration: "1 Year",
      examBody: "TVET CDACC / KNEC"
    },
    {
      level: "Professional Accounting (KASNEB CPA / ATD)",
      grades: "KCSE Mean Grade C+ with C+ in Maths & English (or ATD for CPA)",
      duration: "Flexible Modular",
      examBody: "KASNEB"
    },
    {
      level: "Short & Digital Literacy Courses",
      grades: "Open to all students, professionals and form four leavers",
      duration: "4 - 8 Weeks",
      examBody: "NITA / HI-TECH"
    }
  ];

  return (
    <div className="space-y-16 pb-16">
      {/* Page Header */}
      <div className="bg-[#0f274a] text-white py-14 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-1.5 bg-red-600/30 text-red-200 border border-red-500/40 text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider">
            <span>2026 Academic Year Admissions</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            Admissions & Enrolment Process
          </h1>
          <p className="text-slate-300 text-sm max-w-2xl leading-relaxed">
            Joining HI-TECH College is seamless. Learn about our intake periods, minimum entry qualifications, and how your automated student portal is set up.
          </p>
        </div>
      </div>

      {/* Step by Step Walkthrough */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-[#d92332]">
            Simple 4-Step Pathway
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            How to Apply & Join HI-TECH College
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {steps.map((step, idx) => (
            <div
              key={idx}
              className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-3 relative overflow-hidden"
            >
              <div className="text-3xl font-black text-slate-200">{step.num}</div>
              <h3 className="font-bold text-sm text-slate-900">{step.title}</h3>
              <p className="text-xs text-slate-600 leading-relaxed">{step.description}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Entry Requirements Matrix */}
      <div className="bg-slate-50 py-12 border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-6">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-[#d92332]">
              Eligibility Criteria
            </span>
            <h2 className="text-2xl font-bold text-slate-900">
              Minimum Academic Entry Requirements
            </h2>
          </div>

          <div className="overflow-x-auto bg-white rounded-xl border border-slate-200 shadow-sm">
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="bg-[#153b70] text-white font-bold uppercase tracking-wider text-[11px]">
                <tr>
                  <th className="py-3 px-4">Qualification Level</th>
                  <th className="py-3 px-4">KCSE Entry Grade</th>
                  <th className="py-3 px-4">Standard Duration</th>
                  <th className="py-3 px-4">Examining Board</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {requirementsList.map((req, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/80">
                    <td className="py-3.5 px-4 font-bold text-slate-900">{req.level}</td>
                    <td className="py-3.5 px-4 font-semibold text-blue-900">{req.grades}</td>
                    <td className="py-3.5 px-4 text-slate-600">{req.duration}</td>
                    <td className="py-3.5 px-4">
                      <span className="bg-blue-100 text-blue-800 font-semibold px-2 py-0.5 rounded text-[10px]">
                        {req.examBody}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Intake Calendar & Required Documents */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Intakes */}
        <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center gap-3">
            <Calendar className="w-6 h-6 text-red-600" />
            <h3 className="text-lg font-bold text-slate-900">2026 Intake Schedule</h3>
          </div>
          <div className="space-y-3 pt-2 text-xs">
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between">
              <div>
                <span className="font-bold text-slate-900 block">January Intake</span>
                <span className="text-slate-500 text-[11px]">Reporting: First week of January</span>
              </div>
              <span className="bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded text-[10px]">
                ONGOING
              </span>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between">
              <div>
                <span className="font-bold text-slate-900 block">May Intake</span>
                <span className="text-slate-500 text-[11px]">Reporting: First week of May</span>
              </div>
              <span className="bg-blue-100 text-blue-800 font-bold px-2 py-0.5 rounded text-[10px]">
                OPEN FOR APPLICATION
              </span>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between">
              <div>
                <span className="font-bold text-slate-900 block">September Intake</span>
                <span className="text-slate-500 text-[11px]">Reporting: First week of September</span>
              </div>
              <span className="bg-slate-100 text-slate-600 font-bold px-2 py-0.5 rounded text-[10px]">
                EARLY REGISTRATION
              </span>
            </div>
          </div>
        </div>

        {/* Required Documents */}
        <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center gap-3">
            <FileText className="w-6 h-6 text-blue-700" />
            <h3 className="text-lg font-bold text-slate-900">Required Documents Checklist</h3>
          </div>
          <ul className="space-y-2.5 pt-2 text-xs text-slate-700">
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Copy of KCSE Result Slip / Certificate</span>
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Copy of National ID Card or Birth Certificate</span>
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Two (2) recent passport-sized color photographs</span>
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Copy of School Leaving Certificate from secondary school</span>
            </li>
            <li className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Any prior certificates / transcripts for credit transfer</span>
            </li>
          </ul>
        </div>
      </div>

      {/* CTA Section */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="bg-gradient-to-r from-[#153b70] to-[#0f274a] text-white p-8 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-6">
          <div className="space-y-1 text-center sm:text-left">
            <h3 className="text-xl font-bold">Ready to Start Your Application?</h3>
            <p className="text-xs text-slate-300">
              Apply online in less than 5 minutes and receive an immediate reference number.
            </p>
          </div>
          <button
            onClick={() => onNavigate("apply")}
            className="bg-[#d92332] hover:bg-[#b81d2a] text-white px-6 py-3 rounded-lg font-bold text-xs tracking-wide transition shadow-md flex items-center gap-2"
          >
            <span>Proceed to Online Application</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
```


---

## `src/website/pages/Apply.tsx`

```tsx
import React, { useState } from "react";
import confetti from "canvas-confetti";
import { COURSES_CATALOGUE, COLLEGE_INFO } from "../../data/college";
import { collegeErpService } from "../../services/collegeErpService";
import { CourseProgramme } from "../../types";
import {
  GraduationCap,
  CheckCircle2,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  FileCheck2,
  Clock,
  Lock,
} from "lucide-react";

interface ApplyProps {
  selectedCourse?: CourseProgramme | null;
  initialProgrammeName?: string;
  onNavigateToPortalGuide: () => void;
  onLaunchStudentDashboard: () => void;
}

export default function Apply({
  selectedCourse,
  initialProgrammeName,
  onNavigateToPortalGuide,
  onLaunchStudentDashboard,
}: ApplyProps) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [nationalId, setNationalId] = useState("");
  const [kcseYear, setKcseYear] = useState("2025");
  const [kcseIndex, setKcseIndex] = useState("");
  const [meanGrade, setMeanGrade] = useState("C+");
  const [courseId, setCourseId] = useState(
    selectedCourse?.id || COURSES_CATALOGUE[0].id
  );
  const [customProgramme, setCustomProgramme] = useState<string>(initialProgrammeName || "");
  const [campus, setCampus] = useState(COLLEGE_INFO.campuses[0].name);
  const [intake, setIntake] = useState("May 2026");
  const [mode, setMode] = useState("Full-time");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedAppRef, setSubmittedAppRef] = useState<string | null>(null);

  React.useEffect(() => {
    if (selectedCourse?.id) {
      setCourseId(selectedCourse.id);
    }
    if (initialProgrammeName) {
      setCustomProgramme(initialProgrammeName);
    }
  }, [selectedCourse, initialProgrammeName]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setSubmitError(null);

    const courseTitle =
      customProgramme && !COURSES_CATALOGUE.some((c) => c.id === courseId && c.title === customProgramme)
        ? customProgramme
        : COURSES_CATALOGUE.find((c) => c.id === courseId)?.title || "Diploma in Information Communication Technology (DICT)";

    try {
      const res = await fetch("/api/admissions/apply", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          applicantName: fullName,
          email,
          phone: phoneNumber,
          nationalIdOrIndex: kcseIndex || nationalId || `KCSE-${kcseYear}`,
          programmeName: courseTitle,
          campusName: campus,
          intakeName: `${intake} Intake`,
          studyMode: mode,
          meanGrade,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || "Unable to submit online application.");
      }

      collegeErpService.submitOnlineApplication({
        applicantName: fullName,
        email,
        phoneNumber,
        nationalIdOrIndex: kcseIndex || nationalId || `KCSE-${kcseYear}`,
        targetProgramme: courseTitle,
        targetCampus: campus,
        intake: `${intake} Intake`,
        meanGrade,
      });

      setSubmittedAppRef(json.data.applicationNumber);

      try {
        confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.6 },
        });
      } catch {
        // ignore headless
      }
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Network error submitting application."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const currentCourse = COURSES_CATALOGUE.find((c) => c.id === courseId);

  return (
    <div className="space-y-12 pb-16">
      {/* Header Banner */}
      <div className="bg-[#0f274a] text-white py-12 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-1.5 bg-red-600/30 text-red-200 border border-red-500/40 text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider">
            <span>2026 Online Admissions Portal</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            Apply for Admission to HI-TECH College
          </h1>
          <p className="text-slate-300 text-sm max-w-2xl leading-relaxed">
            Fill in the online application form below. Upon submission, you will receive an official application reference number and an automated admission assessment notification.
          </p>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 sm:px-6">
        {submittedAppRef ? (
          /* Submission Success State */
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl p-8 sm:p-10 space-y-6 animate-fadeIn">
            <div className="w-14 h-14 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>

            <div className="text-center space-y-2">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-600">
                Application Successfully Submitted!
              </span>
              <h2 className="text-2xl font-black text-slate-900">
                Congratulations, {fullName}!
              </h2>
              <p className="text-xs text-slate-600 max-w-md mx-auto">
                Your admission request has been queued in the HI-TECH Admissions & Registrar ERP system.
              </p>
            </div>

            {/* Generated Application Reference */}
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-5 text-center space-y-1.5 max-w-md mx-auto">
              <span className="text-[11px] font-bold uppercase tracking-wider text-blue-800">
                Official Application Reference Number
              </span>
              <div className="font-mono text-xl sm:text-2xl font-black text-[#153b70]">
                {submittedAppRef}
              </div>
              <p className="text-[11px] text-blue-700">
                Programme: <strong>{currentCourse?.title}</strong> ({campus})
              </p>
            </div>

            {/* How Student Gets Portal Explanation */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-3 text-xs text-slate-700">
              <h3 className="font-bold text-slate-900 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-500" />
                <span>Next Step: How You Get Your Student Portal</span>
              </h3>
              <ol className="list-decimal list-inside space-y-2 text-slate-600 pl-1 leading-relaxed">
                <li>
                  Our Admissions Office verifies your KCSE results ({kcseIndex || "KCSE-2025"}) within 24 business hours.
                </li>
                <li>
                  The <strong>Central Registration Generator</strong> automatically creates your official student identity: <strong className="text-blue-900">HCA/STU/2026/001</strong>.
                </li>
                <li>
                  You receive your official Letter of Admission and initial password via SMS and to <code>{email}</code>.
                </li>
                <li>
                  Click <strong>"Student Portal"</strong> on the website to sign in, pick units, and access digital learning materials!
                </li>
              </ol>
            </div>

            {/* Action Buttons */}
            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                onClick={onLaunchStudentDashboard}
                className="w-full sm:w-auto bg-[#153b70] hover:bg-[#0f274a] text-white px-6 py-3 rounded-xl font-bold text-xs tracking-wide transition shadow-md flex items-center justify-center gap-2"
              >
                <Lock className="w-4 h-4" />
                <span>Try Demo Student Portal Access Now</span>
              </button>

              <button
                onClick={onNavigateToPortalGuide}
                className="w-full sm:w-auto bg-slate-100 hover:bg-slate-200 text-slate-700 px-5 py-3 rounded-xl font-semibold text-xs transition"
              >
                Read Portal Access Guide
              </button>
            </div>
          </div>
        ) : (
          /* Application Form */
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-2xl border border-slate-200 shadow-lg p-6 sm:p-10 space-y-8"
          >
            {/* Step 1: Personal Details */}
            <div className="space-y-4">
              <div className="border-b border-slate-100 pb-2">
                <h3 className="font-bold text-sm text-slate-900 uppercase tracking-wider">
                  1. Applicant Personal Details
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Full Legal Name (as on KCSE Certificate) *
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Kelvin Kipchumba"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    National ID / Birth Certificate Number *
                  </label>
                  <input
                    type="text"
                    required
                    value={nationalId}
                    onChange={(e) => setNationalId(e.target.value)}
                    placeholder="e.g. 38491024"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="e.g. kelvin@example.com"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Active Mobile Phone Number (SMS Alerts) *
                  </label>
                  <input
                    type="tel"
                    required
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    placeholder="e.g. 0712 345 678"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
            </div>

            {/* Step 2: Academic Qualifications */}
            <div className="space-y-4">
              <div className="border-b border-slate-100 pb-2">
                <h3 className="font-bold text-sm text-slate-900 uppercase tracking-wider">
                  2. Academic Qualifications
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    KCSE Year *
                  </label>
                  <select
                    value={kcseYear}
                    onChange={(e) => setKcseYear(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                  >
                    <option value="2025">2025</option>
                    <option value="2024">2024</option>
                    <option value="2023">2023</option>
                    <option value="2022">2022</option>
                    <option value="Earlier">2021 or Earlier</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    KCSE Index Number *
                  </label>
                  <input
                    type="text"
                    required
                    value={kcseIndex}
                    onChange={(e) => setKcseIndex(e.target.value)}
                    placeholder="e.g. 2040182001"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    KCSE Mean Grade *
                  </label>
                  <select
                    value={meanGrade}
                    onChange={(e) => setMeanGrade(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white font-semibold"
                  >
                    {["A", "A-", "B+", "B", "B-", "C+", "C", "C-", "D+", "D", "D-", "E"].map(
                      (g) => (
                        <option key={g} value={g}>
                          Grade {g}
                        </option>
                      )
                    )}
                  </select>
                </div>
              </div>
            </div>

            {/* Step 3: Programme Selection */}
            <div className="space-y-4">
              <div className="border-b border-slate-100 pb-2">
                <h3 className="font-bold text-sm text-slate-900 uppercase tracking-wider">
                  3. Course & Campus Choice
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-700 mb-1">
                    Selected Academic Programme *
                  </label>
                  <select
                    value={customProgramme && !COURSES_CATALOGUE.some((c) => c.title === customProgramme) ? "__custom__" : courseId}
                    onChange={(e) => {
                      if (e.target.value !== "__custom__") {
                        setCustomProgramme("");
                        setCourseId(e.target.value);
                      }
                    }}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white font-medium"
                  >
                    {customProgramme && !COURSES_CATALOGUE.some((c) => c.title === customProgramme) && (
                      <option value="__custom__">{customProgramme} (Department Selection)</option>
                    )}
                    {COURSES_CATALOGUE.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title} — {c.level} ({c.duration})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Preferred Campus *
                  </label>
                  <select
                    value={campus}
                    onChange={(e) => setCampus(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                  >
                    {COLLEGE_INFO.campuses.map((camp) => (
                      <option key={camp.name} value={camp.name}>
                        {camp.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Intake Period *
                  </label>
                  <select
                    value={intake}
                    onChange={(e) => setIntake(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                  >
                    <option value="May 2026">May 2026 Intake</option>
                    <option value="September 2026">September 2026 Intake</option>
                    <option value="January 2027">January 2027 Intake</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Study Mode *
                  </label>
                  <select
                    value={mode}
                    onChange={(e) => setMode(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                  >
                    <option value="Full-time">Full-time (Day Classes)</option>
                    <option value="Evening">Evening (5:30 PM - 8:00 PM)</option>
                    <option value="Part-time">Part-time / Weekend</option>
                    <option value="Online">Online / Distance Learning</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Declaration & Submit */}
            <div className="pt-2 border-t border-slate-100 space-y-4">
              <label className="flex items-start gap-2.5 text-xs text-slate-600 cursor-pointer">
                <input type="checkbox" required className="mt-0.5 rounded text-blue-600" />
                <span>
                  I certify that all details provided are accurate and understand that falsification will lead to automatic disqualification. I consent to receive official admission notifications via SMS and email.
                </span>
              </label>

              {submitError && (
                <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-800">
                  {submitError}
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full bg-[#d92332] hover:bg-[#b81d2a] text-white py-3.5 rounded-xl font-bold text-sm tracking-wide transition shadow-lg flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {isSubmitting ? (
                  <span>Processing Application &amp; Assigning Reg ID...</span>
                ) : (
                  <>
                    <span>Submit Application for 2026 Intake</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
```


---

## `src/website/pages/CampusLife.tsx`

```tsx
import React from "react";
import {
  Users,
  Trophy,
  Home,
  Sparkles,
  HeartHandshake,
  Cpu,
  Coffee,
  ShieldCheck,
  CheckCircle2,
  Calendar,
} from "lucide-react";

export default function CampusLife() {
  const clubs = [
    {
      name: "HI-TECH Robotics & AI Club",
      members: "240+ Active Members",
      focus: "Embedded systems, drone automation, computer vision, and machine learning competitions.",
      icon: Cpu,
    },
    {
      name: "Developer Student Circle (Google & Microsoft)",
      members: "380+ Members",
      focus: "Full-stack web, cloud architecture, open source contributions, and weekly code sprints.",
      icon: Sparkles,
    },
    {
      name: "Rotaract Club of HI-TECH College",
      members: "150+ Members",
      focus: "Community service, leadership mentorship, environmental conservation, and social outreach.",
      icon: HeartHandshake,
    },
    {
      name: "Debate & Model United Nations",
      members: "90+ Members",
      focus: "Public speaking, parliamentary debate, critical thinking, and inter-collegiate tournaments.",
      icon: Users,
    },
  ];

  const hostelFeatures = [
    "High-speed campus fiber Wi-Fi in all resident halls",
    "24/7 CCTV surveillance and biometric access turnstiles",
    "Subsidized hot meal plan at the modern campus cafeteria",
    "Quiet study lounges and collaborative project rooms",
    "On-site clinic, student nurse and wellness counselors",
    "Solar water heating and reliable backup power generators",
  ];

  return (
    <div className="space-y-16 pb-16">
      {/* Header Banner */}
      <div className="bg-[#0f274a] text-white py-14 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-1.5 bg-blue-900/60 border border-blue-700/60 text-blue-200 px-3 py-1 rounded-full text-xs font-semibold">
            <Users className="w-3.5 h-3.5 text-amber-300" />
            <span>Vibrant Student Experience</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            Campus Life & Student Experience
          </h1>
          <p className="text-slate-300 text-sm max-w-2xl leading-relaxed">
            At HI-TECH College, learning goes far beyond lecture halls. Discover student clubs, competitive sports, secure hostel facilities, and student leadership opportunities.
          </p>
        </div>
      </div>

      {/* Clubs & Societies */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-[#d92332]">
            Extracurricular Excellence
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            Student Clubs & Innovation Societies
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {clubs.map((club, idx) => {
            const Icon = club.icon;
            return (
              <div
                key={idx}
                className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-3 hover:shadow-md transition"
              >
                <div className="w-11 h-11 rounded-lg bg-blue-50 text-[#153b70] flex items-center justify-center font-bold">
                  <Icon className="w-6 h-6 text-blue-700" />
                </div>
                <h3 className="font-bold text-sm text-slate-900">{club.name}</h3>
                <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded inline-block">
                  {club.members}
                </span>
                <p className="text-xs text-slate-600 leading-relaxed">{club.focus}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Hostel Accommodation & Living */}
      <div className="bg-slate-50 py-12 border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-6 space-y-4">
              <span className="text-xs font-bold uppercase tracking-wider text-[#d92332]">
                Secure Living & Accommodation
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                Hostels & Residential Services
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                We provide affordable, clean, and fully-equipped on-campus and partnered private hostels. Located within walking distance of academic lecture rooms and digital laboratories.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2">
                {hostelFeatures.map((feat, idx) => (
                  <div key={idx} className="flex items-start gap-2 text-xs text-slate-700">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{feat}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-6 bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-sm space-y-4">
              <h3 className="font-bold text-sm text-slate-900 border-b border-slate-100 pb-2">
                Hostel Booking Through Student Portal
              </h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Admitted students can reserve hostel rooms, select room types (Executive Single, 2-Sharing, or 4-Sharing), and pay hostel deposits directly through their <strong>Student Portal</strong>.
              </p>
              <div className="grid grid-cols-3 gap-3 text-center text-xs">
                <div className="p-3 bg-blue-50/70 rounded-lg border border-blue-100">
                  <span className="text-[10px] text-slate-500 block">Single Room</span>
                  <strong className="text-[#153b70] text-sm">KES 14,000</strong>
                  <span className="text-[10px] text-slate-400 block">/ term</span>
                </div>
                <div className="p-3 bg-blue-50/70 rounded-lg border border-blue-100">
                  <span className="text-[10px] text-slate-500 block">2-Sharing</span>
                  <strong className="text-[#153b70] text-sm">KES 9,500</strong>
                  <span className="text-[10px] text-slate-400 block">/ term</span>
                </div>
                <div className="p-3 bg-blue-50/70 rounded-lg border border-blue-100">
                  <span className="text-[10px] text-slate-500 block">4-Sharing</span>
                  <strong className="text-[#153b70] text-sm">KES 6,500</strong>
                  <span className="text-[10px] text-slate-400 block">/ term</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Sports & Recreation */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="bg-gradient-to-r from-[#0f274a] to-[#153b70] text-white p-8 rounded-2xl grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="space-y-2">
            <Trophy className="w-8 h-8 text-amber-400" />
            <h3 className="font-bold text-base text-white">Championship Athletics</h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              HI-TECH teams compete in the Kenya National TVET Sports Organization (KETTISO) tournaments in football, rugby, basketball, and volleyball.
            </p>
          </div>
          <div className="space-y-2">
            <Cpu className="w-8 h-8 text-sky-400" />
            <h3 className="font-bold text-base text-white">E-Sports & Hackathons</h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              Quarterly inter-departmental coding hackathons, cybersecurity CTF challenges, and competitive gaming leagues in our gaming hub.
            </p>
          </div>
          <div className="space-y-2">
            <HeartHandshake className="w-8 h-8 text-emerald-400" />
            <h3 className="font-bold text-base text-white">Student Welfare & Mentorship</h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              Dedicated student guidance counsellors, career placement advisors, and peer tutoring networks to ensure every student succeeds.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
```


---

## `src/website/pages/Contact.tsx`

```tsx
import React, { useState } from "react";
import { COLLEGE_INFO } from "../../data/college";
import {
  MapPin,
  Phone,
  Mail,
  Clock,
  Send,
  CheckCircle2,
  Building,
  ShieldCheck,
} from "lucide-react";

export default function Contact() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [department, setDepartment] = useState("Admissions Office");
  const [message, setMessage] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    setTimeout(() => {
      setName("");
      setEmail("");
      setPhone("");
      setMessage("");
    }, 500);
  };

  return (
    <div className="space-y-16 pb-16">
      {/* Header Banner */}
      <div className="bg-[#0f274a] text-white py-12 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-1.5 bg-blue-900/60 border border-blue-700/60 text-blue-200 px-3 py-1 rounded-full text-xs font-semibold">
            <MapPin className="w-3.5 h-3.5 text-amber-300" />
            <span>Multi-Campus Network Across Kenya</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            Contact HI-TECH College
          </h1>
          <p className="text-slate-300 text-sm max-w-2xl leading-relaxed">
            Have questions about admissions, academic certificates, fee payments, or campus tours? Get in touch with our admissions counsellors and administrative team.
          </p>
        </div>
      </div>

      {/* Main Grid: Form & Contact Info */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Enquiry Form */}
          <div className="lg:col-span-7 bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-sm space-y-6">
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Send an Enquiry / Request Callback
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Our support desk will respond within 4 business hours.
              </p>
            </div>

            {submitted ? (
              <div className="p-6 bg-emerald-50 border border-emerald-200 rounded-xl text-center space-y-2">
                <CheckCircle2 className="w-8 h-8 text-emerald-600 mx-auto" />
                <h4 className="font-bold text-sm text-emerald-900">Thank you for your enquiry!</h4>
                <p className="text-xs text-emerald-700">
                  Your message has been assigned to the <strong>{department}</strong> desk. An admissions advisor will contact you shortly.
                </p>
                <button
                  onClick={() => setSubmitted(false)}
                  className="mt-3 text-xs font-bold text-emerald-800 underline"
                >
                  Send another message
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Your Full Name *</label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Mary Atieno"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Email Address *</label>
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="e.g. mary@gmail.com"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Phone Number *</label>
                    <input
                      type="tel"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="e.g. 0722 000 111"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Target Department *</label>
                    <select
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                    >
                      <option value="Admissions Office">Admissions & Enrolment</option>
                      <option value="School of Computing">School of Computing & IT</option>
                      <option value="School of Business">School of Business Studies</option>
                      <option value="Finance & Fees">Finance & Fee Enquiries</option>
                      <option value="Academic Registrar">Registrar & Transcripts</option>
                      <option value="Student Support Desk">Student Portal & IT Support</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Your Message or Enquiry *</label>
                  <textarea
                    rows={4}
                    required
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Describe your inquiry (e.g. course fees, intake dates, hostel availability)..."
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <button
                  type="submit"
                  className="bg-[#153b70] hover:bg-[#0f274a] text-white px-6 py-3 rounded-lg font-bold text-xs transition flex items-center gap-2 shadow-sm"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send Message</span>
                </button>
              </form>
            )}
          </div>

          {/* Contact Details & Campuses */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-[#0f274a] text-white p-6 rounded-2xl space-y-4">
              <h3 className="font-bold text-base text-white">Central Institutional Contacts</h3>

              <div className="space-y-3 text-xs text-slate-300">
                <div className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                  <div>
                    <strong className="text-white block">Main Campus Headquarters</strong>
                    <span>{COLLEGE_INFO.headquarters.address}, {COLLEGE_INFO.headquarters.city}</span>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Phone className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                  <div>
                    <strong className="text-white block">Admissions Helplines</strong>
                    <span>{COLLEGE_INFO.contacts.admissionsPhone} / {COLLEGE_INFO.contacts.mainPhone}</span>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Mail className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                  <div>
                    <strong className="text-white block">Official Email</strong>
                    <span>{COLLEGE_INFO.contacts.email}</span>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Clock className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <strong className="text-white block">Office Working Hours</strong>
                    <span>Monday - Friday: 7:30 AM - 6:00 PM</span>
                    <span className="block">Saturday: 8:00 AM - 2:00 PM</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Campus List Preview */}
            <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-3 text-xs">
              <h4 className="font-bold text-slate-900 border-b border-slate-100 pb-2">
                Regional Campuses
              </h4>
              {COLLEGE_INFO.campuses.slice(1).map((camp, idx) => (
                <div key={idx} className="space-y-0.5 pb-2 border-b border-slate-100 last:border-0 last:pb-0">
                  <span className="font-bold text-slate-900">{camp.name}</span>
                  <p className="text-slate-500 text-[11px]">{camp.address}</p>
                  <p className="text-blue-700 font-mono text-[11px]">{camp.phone}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
```


---

## `src/website/pages/CourseDetails.tsx`

```tsx
import React from "react";
import { CourseProgramme } from "../../types";
import {
  Clock,
  Award,
  BookOpen,
  ArrowRight,
  CheckCircle2,
  Calendar,
  DollarSign,
  ChevronLeft,
  Briefcase,
  Layers,
  Download,
  Share2,
} from "lucide-react";

interface CourseDetailsProps {
  course: CourseProgramme;
  onBack: () => void;
  onApply: (course: CourseProgramme) => void;
}

export default function CourseDetails({ course, onBack, onApply }: CourseDetailsProps) {
  return (
    <div className="space-y-12 pb-16">
      {/* Top Banner */}
      <div className="bg-[#0f274a] text-white py-12 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto space-y-4">
          <button
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs text-blue-200 hover:text-white transition"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Back to Academics & Course Catalog</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <span className="bg-red-600 text-white text-[11px] font-bold px-2.5 py-0.5 rounded-full uppercase tracking-wider">
              {course.level}
            </span>
            <span className="bg-blue-800 text-blue-200 text-[11px] font-bold px-2.5 py-0.5 rounded-full">
              {course.examiningBody}
            </span>
            <span className="text-xs font-mono text-slate-300">Code: {course.code}</span>
          </div>

          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight max-w-4xl">
            {course.title}
          </h1>

          <p className="text-slate-300 text-xs sm:text-sm font-medium">
            {course.department}
          </p>
        </div>
      </div>

      {/* Main Content Layout */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left Column: Programme Information */}
          <div className="lg:col-span-8 space-y-8">
            {/* Overview Section */}
            <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-sm space-y-4">
              <h2 className="text-lg font-bold text-slate-900 border-b border-slate-100 pb-3">
                Programme Overview
              </h2>
              <p className="text-sm text-slate-700 leading-relaxed">
                {course.overview}
              </p>
            </div>

            {/* Key Curriculum Modules */}
            <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-sm space-y-4">
              <h2 className="text-lg font-bold text-slate-900 border-b border-slate-100 pb-3 flex items-center justify-between">
                <span>Key Curriculum Units & Modules</span>
                <span className="text-xs font-normal text-slate-500">
                  {course.keyModules.length} Core Units
                </span>
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                {course.keyModules.map((module, idx) => (
                  <div
                    key={idx}
                    className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs font-medium text-slate-800 flex items-start gap-2.5"
                  >
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{module}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Career Opportunities */}
            <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-sm space-y-4">
              <h2 className="text-lg font-bold text-slate-900 border-b border-slate-100 pb-3">
                Career Pathways & Employment Opportunities
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                {course.careerOpportunities.map((career, idx) => (
                  <div
                    key={idx}
                    className="p-3 bg-blue-50/60 border border-blue-200/60 rounded-lg text-xs font-medium text-blue-900 flex items-center gap-2.5"
                  >
                    <Briefcase className="w-4 h-4 text-blue-700 shrink-0" />
                    <span>{career}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Column: Admission Summary & Tuition Card */}
          <div className="lg:col-span-4 space-y-6">
            <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-lg space-y-6 sticky top-24">
              <div>
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                  Tuition Fee Structure
                </span>
                <div className="text-3xl font-black text-[#153b70] mt-1">
                  KES {course.tuitionPerTerm.toLocaleString()}{" "}
                  <span className="text-xs font-normal text-slate-500">/ Trimester</span>
                </div>
                <div className="text-[11px] text-slate-500 mt-1">
                  Payable in flexible monthly instalments or via M-Pesa STK push.
                </div>
              </div>

              <div className="border-t border-slate-100 pt-4 space-y-3 text-xs">
                <div>
                  <span className="text-slate-500 block">Minimum Requirement:</span>
                  <span className="font-bold text-slate-800">{course.minimumRequirements}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Course Duration:</span>
                  <span className="font-bold text-slate-800">{course.duration}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Available Intakes:</span>
                  <span className="font-bold text-slate-800">{course.intake.join(", ")}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Study Modes:</span>
                  <span className="font-bold text-slate-800">{course.mode.join(", ")}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">Examining Body:</span>
                  <span className="font-bold text-blue-800">{course.examiningBody}</span>
                </div>
              </div>

              <div className="space-y-2.5 pt-2">
                <button
                  onClick={() => onApply(course)}
                  className="w-full bg-[#d92332] hover:bg-[#b81d2a] text-white py-3 rounded-xl font-bold text-xs tracking-wide transition shadow-md flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>Apply for this Programme</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  onClick={onBack}
                  className="w-full bg-slate-100 hover:bg-slate-200 text-slate-700 py-2.5 rounded-xl font-semibold text-xs transition text-center"
                >
                  Back to All Courses
                </button>
              </div>

              <div className="p-3 bg-amber-50 rounded-lg border border-amber-200 text-[11px] text-amber-900 leading-snug">
                <strong>Portal Activation Note:</strong> Admitted students in this course will receive their official registration number within 24 hours of offer acceptance.
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
```


---

## `src/website/pages/Home.tsx`

```tsx
import React, { useState } from "react";
import Hero from "../components/Hero";
import CourseCard from "../components/CourseCard";
import ScrollView from "../../components/ScrollView";
import { COURSES_CATALOGUE, NEWS_AND_EVENTS, COLLEGE_INFO, FAQS_LIST } from "../../data/college";
import { CourseProgramme } from "../../types";
import {
  GraduationCap,
  ShieldCheck,
  Cpu,
  BookOpen,
  Award,
  Users,
  CheckCircle2,
  ArrowRight,
  Lock,
  Calendar,
  Building,
  Layers,
  HelpCircle,
} from "lucide-react";

interface HomeProps {
  onNavigate: (page: string) => void;
  onSelectCourse: (course: CourseProgramme) => void;
  onOpenPortalModal: () => void;
}

export default function Home({ onNavigate, onSelectCourse, onOpenPortalModal }: HomeProps) {
  const [courseLayout, setCourseLayout] = useState<"scroll" | "grid">("scroll");
  const featuredCourses = COURSES_CATALOGUE.filter((c) => c.featured);
  const latestNews = NEWS_AND_EVENTS.slice(0, 3);

  return (
    <div className="space-y-16 pb-16">
      {/* Hero Section */}
      <Hero
        onNavigate={onNavigate}
        onOpenPortalModal={onOpenPortalModal}
      />

      {/* Special Banner: "How Can Students Get Portal" Quick Explanation */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="bg-gradient-to-r from-[#153b70] via-[#102b55] to-[#07162c] text-white rounded-2xl p-6 sm:p-8 shadow-xl border border-blue-900/40 relative overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-8 space-y-3">
              <p className="text-xs font-semibold text-amber-300">
                Student Portal Access Information
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-balance">
                How Can a Student Access the HI-TECH Portal?
              </h2>
              <p className="text-sm sm:text-base text-slate-200 leading-relaxed max-w-2xl">
                Every admitted student receives an official <strong>Student Registration Number</strong> (e.g., <code>HCA/STU/2026/001</code>). Simply click <strong>"Student Portal"</strong> on the top right of this website to view units, download official transcripts, pay fees via M-Pesa STK push, and take online CBT assessments.
              </p>
              <div className="pt-2 flex flex-wrap items-center gap-3">
                <button
                  onClick={onOpenPortalModal}
                  className="bg-[#d92332] hover:bg-[#b81d2a] text-white px-5 py-2.5 rounded-lg text-xs font-semibold transition flex items-center gap-2 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Lock className="w-4 h-4" />
                  <span>Launch Student Portal Now</span>
                </button>
                <button
                  onClick={() => onNavigate("portal-guide")}
                  className="bg-white/10 hover:bg-white/20 text-white border border-white/20 px-4 py-2.5 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <HelpCircle className="w-4 h-4 text-amber-300" />
                  <span>Read Full Access Guide</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-white/15 pt-5 lg:pt-0 lg:pl-6 space-y-3 text-xs">
              <div className="font-semibold text-amber-300 text-sm">
                4-Step Portal Journey
              </div>
              <ol className="space-y-2.5 text-slate-200">
                <li className="flex items-baseline gap-2.5">
                  <span className="font-mono font-bold text-amber-300 shrink-0">01.</span>
                  <span>Apply online &amp; submit KCSE index</span>
                </li>
                <li className="flex items-baseline gap-2.5">
                  <span className="font-mono font-bold text-amber-300 shrink-0">02.</span>
                  <span>System issues <strong className="font-mono">HCA/STU/2026/001</strong></span>
                </li>
                <li className="flex items-baseline gap-2.5">
                  <span className="font-mono font-bold text-amber-300 shrink-0">03.</span>
                  <span>Log in with Reg No &amp; initial PIN</span>
                </li>
                <li className="flex items-baseline gap-2.5">
                  <span className="font-mono font-bold text-emerald-300 shrink-0">04.</span>
                  <span>Manage units, timetable &amp; results</span>
                </li>
              </ol>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Programmes Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#d92332] mb-1">
              Accredited TVET Qualifications
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight text-balance">
              Featured Academic Programmes
            </h2>
            <p className="text-slate-600 text-sm mt-1 max-w-xl">
              Curricula designed in consultation with industry leaders, examined by TVET CDACC, KNEC, and KASNEB.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 self-start md:self-auto">
            <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg border border-slate-200 text-xs">
              <button
                type="button"
                onClick={() => setCourseLayout("scroll")}
                className={`px-3 py-1.5 rounded-md font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  courseLayout === "scroll"
                    ? "bg-white text-[#153b70] shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                ScrollView Carousel
              </button>
              <button
                type="button"
                onClick={() => setCourseLayout("grid")}
                className={`px-3 py-1.5 rounded-md font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  courseLayout === "grid"
                    ? "bg-white text-[#153b70] shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Grid View
              </button>
            </div>

            <button
              onClick={() => onNavigate("academics")}
              className="inline-flex items-center gap-1.5 text-sm font-bold text-[#153b70] hover:text-[#0f274a] transition whitespace-nowrap shrink-0"
            >
              <span>View All {COURSES_CATALOGUE.length} Programmes</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Courses ScrollView Carousel or Grid */}
        {courseLayout === "scroll" ? (
          <ScrollView
            direction="horizontal"
            snap
            showArrows
            fadeColor="from-slate-50"
            ariaLabel="Academic programmes horizontal showcase"
          >
            <div className="flex gap-5 pb-3 px-1">
              {COURSES_CATALOGUE.map((course) => (
                <div key={course.id} className="w-[300px] sm:w-[340px] shrink-0 scrollview-snap-item flex">
                  <CourseCard
                    course={course}
                    onSelect={onSelectCourse}
                    onApply={() => {
                      onSelectCourse(course);
                      onNavigate("apply");
                    }}
                  />
                </div>
              ))}
            </div>
          </ScrollView>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {featuredCourses.map((course) => (
              <CourseCard
                key={course.id}
                course={course}
                onSelect={onSelectCourse}
                onApply={() => {
                  onSelectCourse(course);
                  onNavigate("apply");
                }}
              />
            ))}
          </div>
        )}
      </section>

      {/* Why Choose HI-TECH College */}
      <section className="bg-slate-100 py-16 border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-12">
          <div className="text-center max-w-2xl mx-auto space-y-3">
            <span className="text-xs font-semibold text-[#d92332]">
              Institutional Advantages
            </span>
            <h2 className="text-3xl font-bold text-slate-900 tracking-tight text-balance">
              Why Choose HI-TECH College?
            </h2>
            <p className="text-slate-600 text-sm">
              We bridge the gap between classroom theory and enterprise technology readiness through high-standard TVET training.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-3">
              <div className="w-12 h-12 rounded-lg bg-blue-50 text-[#153b70] flex items-center justify-center font-bold">
                <ShieldCheck className="w-6 h-6 text-blue-700" />
              </div>
              <h3 className="font-bold text-slate-900 text-base">TVETA & CDACC Accredited</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Fully registered by the Ministry of Education & TVETA. Nationally recognized certifications accepted across public and private sectors.
              </p>
            </div>

            <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-3">
              <div className="w-12 h-12 rounded-lg bg-red-50 text-red-600 flex items-center justify-center font-bold">
                <Cpu className="w-6 h-6 text-[#d92332]" />
              </div>
              <h3 className="font-bold text-slate-900 text-base">38+ Modern Computing Labs</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Equipped with high-performance workstations, Cisco networking racks, AI GPU environments, and hardware diagnostics bays.
              </p>
            </div>

            <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-3">
              <div className="w-12 h-12 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
                <Lock className="w-6 h-6 text-emerald-600" />
              </div>
              <h3 className="font-bold text-slate-900 text-base">Integrated Digital ERP</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Real-time Student Portal for online unit registration, M-Pesa STK payments, e-transcripts, CBT exam practice, and library reservations.
              </p>
            </div>

            <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm space-y-3">
              <div className="w-12 h-12 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center font-bold">
                <Award className="w-6 h-6 text-purple-600" />
              </div>
              <h3 className="font-bold text-slate-900 text-base">100% Industry Attachment</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Active partnerships with over 180 leading technology firms, telecom providers, banks, and public corporations for guaranteed attachment.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Latest News & Announcements */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-[#d92332] mb-1">
              Campus Updates
            </div>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              News & Academic Notices
            </h2>
          </div>
          <button
            onClick={() => onNavigate("news")}
            className="inline-flex items-center gap-1.5 text-sm font-bold text-[#153b70] hover:text-[#0f274a] transition self-start"
          >
            <span>Read All News</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {latestNews.map((article) => (
            <div
              key={article.id}
              onClick={() => onNavigate("news")}
              className="bg-white border border-slate-200 rounded-xl p-5 hover:border-blue-400 hover:shadow-md transition cursor-pointer flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded">
                    {article.category}
                  </span>
                  <span className="text-slate-400 flex items-center gap-1">
                    <Calendar className="w-3 h-3" />
                    {article.publishedDate}
                  </span>
                </div>
                <h3 className="font-bold text-slate-900 text-sm hover:text-[#153b70] transition leading-snug">
                  {article.title}
                </h3>
                <p className="text-xs text-slate-600 line-clamp-3 leading-relaxed">
                  {article.summary}
                </p>
              </div>

              <div className="pt-4 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-[#153b70]">
                <span>Read Full Notice</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Frequently Asked Questions Preview */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-10 space-y-6">
          <div className="text-center max-w-xl mx-auto space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#d92332]">
              Student Enquiries
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              Frequently Asked Questions
            </h2>
            <p className="text-slate-600 text-xs">
              Quick answers to the most common questions regarding admissions, registration numbers, and portal access.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4">
            {FAQS_LIST.slice(0, 4).map((faq, idx) => (
              <div key={idx} className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2">
                <h4 className="font-bold text-xs sm:text-sm text-slate-900 flex items-start gap-2">
                  <HelpCircle className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
                  <span>{faq.question}</span>
                </h4>
                <p className="text-xs text-slate-600 pl-6 leading-relaxed">
                  {faq.answer}
                </p>
              </div>
            ))}
          </div>

          <div className="text-center pt-2">
            <button
              onClick={() => onNavigate("resources")}
              className="text-xs font-bold text-[#153b70] hover:underline"
            >
              View More FAQs & Downloadable Resources →
            </button>
          </div>
        </div>
      </section>

      {/* Final Call to Action */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="bg-[#0f274a] text-white rounded-2xl p-8 sm:p-12 text-center space-y-6 relative overflow-hidden">
          <div className="max-w-2xl mx-auto space-y-3">
            <h2 className="text-2xl sm:text-4xl font-black tracking-tight">
              Ready to Kickstart Your Career at HI-TECH College?
            </h2>
            <p className="text-slate-300 text-sm">
              Applications for the 2026 Academic Year intakes are currently being processed. Secure your admission place and receive your registration number today.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4">
            <button
              onClick={() => onNavigate("apply")}
              className="bg-[#d92332] hover:bg-[#b81d2a] text-white px-7 py-3 rounded-lg font-bold text-sm tracking-wide transition shadow-lg flex items-center gap-2"
            >
              <span>Apply Online Now</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              onClick={onOpenPortalModal}
              className="bg-white/10 hover:bg-white/20 text-white border border-white/20 px-6 py-3 rounded-lg font-semibold text-sm transition"
            >
              Access Student Portal
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
```


---

## `src/website/pages/News.tsx`

```tsx
import React, { useState } from "react";
import { NEWS_AND_EVENTS } from "../../data/college";
import { NewsArticle } from "../../types";
import {
  Calendar,
  Clock,
  User,
  ArrowRight,
  Sparkles,
  Share2,
  X,
  AlertCircle,
} from "lucide-react";

export default function News() {
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [activeArticle, setActiveArticle] = useState<NewsArticle | null>(null);

  const categories = ["ALL", "Academics", "Admissions", "Events", "Research"];

  const filteredNews = NEWS_AND_EVENTS.filter((article) => {
    return selectedCategory === "ALL" || article.category === selectedCategory;
  });

  return (
    <div className="space-y-12 pb-16">
      {/* Header Banner */}
      <div className="bg-[#0f274a] text-white py-12 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-1.5 bg-red-600/30 text-red-200 border border-red-500/40 text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider">
            <span>Official Communications</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            News, Announcements & Events
          </h1>
          <p className="text-slate-300 text-sm max-w-2xl leading-relaxed">
            Stay up to date with the latest academic circulars, admission deadlines, graduation updates, and tech community highlights.
          </p>
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="flex flex-wrap items-center gap-2">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition ${
                selectedCategory === cat
                  ? "bg-[#153b70] text-white shadow-sm"
                  : "bg-white text-slate-600 hover:bg-slate-100 border border-slate-200"
              }`}
            >
              {cat === "ALL" ? "All Updates" : cat}
            </button>
          ))}
        </div>
      </div>

      {/* Articles Grid */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredNews.map((article) => (
            <div
              key={article.id}
              className="bg-white rounded-2xl border border-slate-200 hover:border-blue-400 hover:shadow-lg transition p-6 flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded-full border border-blue-200">
                    {article.category}
                  </span>
                  <span className="text-slate-400 flex items-center gap-1 text-[11px]">
                    <Clock className="w-3 h-3" />
                    {article.readTime}
                  </span>
                </div>

                <h3
                  onClick={() => setActiveArticle(article)}
                  className="font-bold text-slate-900 text-base hover:text-[#153b70] transition cursor-pointer leading-snug"
                >
                  {article.title}
                </h3>

                <p className="text-xs text-slate-600 line-clamp-3 leading-relaxed">
                  {article.summary}
                </p>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="text-slate-400 font-mono text-[11px] flex items-center gap-1">
                  <Calendar className="w-3 h-3" />
                  {article.publishedDate}
                </span>

                <button
                  onClick={() => setActiveArticle(article)}
                  className="text-xs font-bold text-[#153b70] hover:text-[#0f274a] flex items-center gap-1"
                >
                  <span>Read More</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Article Modal Dialog */}
      {activeArticle && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full overflow-hidden flex flex-col max-h-[85vh]">
            <div className="bg-[#0f274a] text-white p-5 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-blue-200 bg-blue-900/60 px-2.5 py-0.5 rounded">
                  {activeArticle.category}
                </span>
                <div className="text-xs text-slate-300 mt-1">
                  Published: {activeArticle.publishedDate} by {activeArticle.author}
                </div>
              </div>
              <button
                onClick={() => setActiveArticle(null)}
                className="text-slate-300 hover:text-white p-1 rounded-lg hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 sm:p-8 overflow-y-auto space-y-4">
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900 leading-tight">
                {activeArticle.title}
              </h2>

              <div className="p-3 bg-blue-50 border border-blue-200 rounded-lg text-xs font-medium text-blue-900">
                {activeArticle.summary}
              </div>

              <div className="text-xs sm:text-sm text-slate-700 leading-relaxed space-y-3">
                <p>{activeArticle.content}</p>
                <p>
                  For further clarification regarding this circular or upcoming deadlines, please contact the Academic Registrar's office at <code>info@hitech.ac.ke</code> or visit your respective department on campus.
                </p>
              </div>
            </div>

            <div className="bg-slate-50 p-4 border-t border-slate-200 flex justify-end">
              <button
                onClick={() => setActiveArticle(null)}
                className="bg-[#153b70] text-white px-5 py-2 rounded-lg text-xs font-bold"
              >
                Close Notice
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
```


---

## `src/website/pages/PublicGovernancePages.tsx`

```tsx
import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Compass,
  Cookie,
  FileText,
  Home as HomeIcon,
  Loader2,
  Lock,
  QrCode,
  Scale,
  SearchX,
  ShieldCheck,
  SlidersHorizontal,
  Wallet,
} from 'lucide-react';
import { COLLEGE_INFO, COURSES_CATALOGUE } from '../../data/college';
import { campusServicesService } from '../../services/campusServicesService';
import {
  CONSENT_VERSION,
  STORAGE_INVENTORY,
  getConsentRecord,
  withdrawOptionalConsent,
} from '../../lib/consent';

interface PublicGovernancePagesProps {
  page:
    | 'verify'
    | 'privacy-policy'
    | 'cookie-policy'
    | 'terms'
    | 'accessibility'
    | 'fees'
    | 'sitemap'
    | 'not-found';
  onNavigate: (page: string) => void;
  onOpenPortalModal: () => void;
  onOpenCookieSettings?: () => void;
  onSwitchToERP?: (role: string) => void;
}

interface VerifyState {
  found: boolean;
  code: string;
  kind?: string;
  title?: string;
  holder?: string;
  status?: string;
  detail?: string;
  meta?: string;
}

export default function PublicGovernancePages({
  page,
  onNavigate,
  onOpenPortalModal,
  onOpenCookieSettings,
  onSwitchToERP,
}: PublicGovernancePagesProps) {
  const [verifyCode, setVerifyCode] = useState('HCA-SIG-9A41C7E2');
  const [verifying, setVerifying] = useState(false);
  const [verifyResult, setVerifyResult] = useState<VerifyState | null>(null);
  const [liveProgrammes, setLiveProgrammes] = useState<
    Array<{
      code: string;
      title: string;
      level: string;
      examBody: string;
      tuitionPerSemesterKes: number;
    }>
  >([]);

  const handleVerify = useCallback(async (raw: string) => {
    const clean = raw.trim();
    if (!clean) return;
    setVerifying(true);
    try {
      const res = await fetch(`/api/platform/verify/${encodeURIComponent(clean)}`);
      if (res.ok) {
        const json = await res.json();
        const data = json?.data;
        if (data?.verified) {
          const kindLabel =
            data.sourceType === 'DIGITAL_SIGNATURE'
              ? 'Signed Institutional Record'
              : data.sourceType === 'STUDENT_REGISTRATION'
              ? 'Privacy-Minimized Student Enrolment'
              : 'Issued College Document';
          setVerifyResult({
            found: true,
            code: data.code || clean,
            kind: kindLabel,
            title: data.title || 'Verified Institutional Record',
            holder: data.holderMasked || 'Verified Holder',
            status: data.status || 'VERIFIED',
            detail: data.reference ? `${kindLabel} · ${data.reference}` : kindLabel,
            meta: `Code: ${data.code || clean} · Issued: ${
              String(data.issuedAt || '').slice(0, 10) || 'Verified'
            } · Cloud SQL Registry`,
          });
          return;
        }
      }
    } catch {
      // Fallback cleanly
    } finally {
      setVerifying(false);
    }

    const localMatch = campusServicesService.verifyPublicCredential(clean);
    if (localMatch.found) {
      setVerifyResult({
        found: true,
        code: localMatch.verificationCode || clean,
        kind: localMatch.awardType || 'Credential',
        title: localMatch.programme,
        holder: localMatch.maskedHolderName,
        status: localMatch.status,
        detail: `Award: ${localMatch.awardType} · Issued: ${localMatch.issueDate}`,
        meta: `Verification Count: ${localMatch.verificationCount}`,
      });
    } else {
      setVerifyResult({ found: false, code: clean });
    }
  }, []);

  useEffect(() => {
    if (page === 'verify') {
      const q = new URLSearchParams(window.location.search).get('code');
      if (q) {
        setVerifyCode(q);
        void handleVerify(q);
      }
    }
    if (page === 'fees') {
      fetch('/api/platform/academic-structure')
        .then((r) => r.json())
        .then((json) => {
          if (json?.success && Array.isArray(json?.data?.programmes)) {
            setLiveProgrammes(json.data.programmes);
          }
        })
        .catch(() => {});
    }
  }, [page, handleVerify]);

  if (page === 'verify') {
    return (
      <section className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-6">
        <div className="rounded-2xl bg-[#102D50] text-white p-6 sm:p-8 shadow-lg">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-[#F5EBDD]">
            <QrCode className="w-4 h-4 text-amber-400" />
            <span>OFFICIAL PUBLIC VERIFICATION PORTAL (/verify)</span>
          </div>
          <h1 className="mt-3 text-2xl sm:text-3xl font-black tracking-tight">
            Verify HI-TECH Certificates, Signatures &amp; Student Status
          </h1>
          <p className="mt-2 text-sm text-blue-100 leading-relaxed">
            Employers, licensing bodies, and guardians can validate issued institutional documents,
            digital signatures, and active student registration numbers without exposing confidential
            grades or personal contact data.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={verifyCode}
              onChange={(e) => setVerifyCode(e.target.value)}
              placeholder="Enter Signature ID (HCA-SIG-...), Student Reg (HCA/STU/...), or Credential Code"
              className="flex-1 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-mono uppercase focus:border-[#1769AA] outline-none"
            />
            <button
              type="button"
              disabled={verifying}
              onClick={() => void handleVerify(verifyCode)}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1769AA] hover:bg-[#102D50] px-6 py-2.5 text-sm font-extrabold text-white transition disabled:opacity-60"
            >
              {verifying && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Verify Record</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="font-semibold">Quick lookup samples:</span>
            {['HCA-SIG-9A41C7E2', 'HCA/STU/2026/001', 'HTC-2026-8419-Y7'].map(
              (sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => {
                    setVerifyCode(sample);
                    void handleVerify(sample);
                  }}
                  className="rounded-lg border border-slate-200 bg-[#F4F7FB] px-2.5 py-1 font-mono text-[11px] font-bold text-[#102D50] hover:border-[#1769AA]"
                >
                  {sample}
                </button>
              )
            )}
          </div>

          {verifyResult && (
            <div
              className={`rounded-xl border p-5 space-y-2 ${
                verifyResult.found
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
                  : 'border-red-200 bg-red-50 text-red-900'
              }`}
            >
              {verifyResult.found ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-black text-base">
                      <ShieldCheck className="w-5 h-5 text-emerald-700" />
                      <span>{verifyResult.holder}</span>
                    </div>
                    <span className="rounded-full bg-emerald-700 px-3 py-0.5 text-[11px] font-black text-white">
                      {verifyResult.status}
                    </span>
                  </div>
                  <div className="text-sm font-bold">{verifyResult.title}</div>
                  <div className="text-xs text-emerald-900">
                    {verifyResult.kind} · {verifyResult.detail}
                  </div>
                  <div className="text-xs font-semibold text-emerald-800">{verifyResult.meta}</div>
                </>
              ) : (
                <div className="text-sm font-bold">
                  No active or historical institutional record matched code &ldquo;{verifyResult.code}&rdquo;.
                  Confirm the exact code printed on the official transcript or certificate QR code.
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    );
  }

  if (page === 'fees') {
    const rows =
      liveProgrammes.length > 0
        ? liveProgrammes
        : COURSES_CATALOGUE.slice(0, 8).map((c) => ({
            code: c.code,
            title: c.title,
            level: c.level,
            examBody: c.examiningBody,
            tuitionPerSemesterKes: c.tuitionPerTerm || 28500,
          }));

    return (
      <section className="max-w-5xl mx-auto px-4 sm:px-6 py-12 space-y-6">
        <div className="rounded-2xl bg-[#102D50] text-white p-6 sm:p-8 shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-[#F5EBDD]">
              <Wallet className="w-4 h-4 text-amber-400" />
              <span>OFFICIAL TUITION &amp; PAYMENT GUIDE</span>
            </div>
            <h1 className="mt-3 text-2xl sm:text-3xl font-black tracking-tight">
              HI-TECH College Fee Structure
            </h1>
            <p className="mt-1 text-sm text-blue-100">
              Transparent semester tuition schedule &amp; official M-Pesa / Bank payment channels.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('apply')}
            className="rounded-xl bg-[#B83232] hover:bg-[#992626] px-5 py-2.5 text-sm font-extrabold text-white transition shrink-0"
          >
            Apply Online
          </button>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F4F7FB] text-[11px] font-black uppercase text-[#102D50] border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Programme Title</th>
                  <th className="px-4 py-3">Level</th>
                  <th className="px-4 py-3">Exam Body</th>
                  <th className="px-4 py-3 text-right">Tuition / Semester</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((r) => (
                  <tr key={r.code} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono font-bold text-[#1769AA]">{r.code}</td>
                    <td className="px-4 py-3 font-bold text-[#102D50]">{r.title}</td>
                    <td className="px-4 py-3 text-slate-600">{r.level}</td>
                    <td className="px-4 py-3 text-slate-600">{r.examBody}</td>
                    <td className="px-4 py-3 text-right font-extrabold text-[#102D50]">
                      KES {Number(r.tuitionPerSemesterKes || 0).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-2xl border border-amber-200 bg-[#F5EBDD] p-5 text-xs text-[#102D50] space-y-1.5">
          <div className="font-black text-sm">Official Fee Payment Channels (Zero Cash Policy)</div>
          <p>
            All tuition payments must be settled via M-Pesa Paybill (Account: Student Registration
            Number e.g. <span className="font-mono font-bold">HCA/STU/2026/0001</span>) or official
            bank deposit verified through the Student Portal Finance Ledger.
          </p>
        </div>
      </section>
    );
  }

  if (page === 'cookie-policy') {
    const activeConsent = getConsentRecord();
    return (
      <section className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-6">
        <div className="rounded-2xl bg-[#102D50] text-white p-6 sm:p-8 shadow-lg">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-[#F5EBDD]">
            <Cookie className="w-4 h-4 text-amber-400" />
            <span>COOKIE &amp; BROWSER STORAGE POLICY · VERSION {CONSENT_VERSION}</span>
          </div>
          <h1 className="mt-3 text-2xl sm:text-3xl font-black tracking-tight">
            HI-TECH College Cookie &amp; Tracking Governance Policy
          </h1>
          <p className="mt-2 text-xs sm:text-sm text-blue-100 leading-relaxed">
            Strict consent-before-execution enforcement for optional functional, analytics, and
            outreach scripts in compliance with the Kenya Data Protection Act, 2019 (ODPC).
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="rounded-xl border border-slate-200 bg-[#F4F7FB] p-4 space-y-1">
              <div className="font-extrabold text-[#102D50]">Policy Version &amp; Expiry</div>
              <p className="text-slate-600">
                Current version: <span className="font-mono font-bold text-[#102D50]">{CONSENT_VERSION}</span>. Consent records remain valid for 12 months or until policy version updates require re-confirmation.
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-[#F4F7FB] p-4 space-y-1">
              <div className="font-extrabold text-[#102D50]">Current Browser Status</div>
              <p className="text-slate-600">
                {activeConsent
                  ? `Necessary: On · Functional: ${activeConsent.functional ? 'On' : 'Blocked'} · Analytics: ${activeConsent.analytics ? 'On' : 'Blocked'} · Marketing: ${activeConsent.marketing ? 'On' : 'Blocked'}`
                  : 'No optional cookies approved — all optional scripts & preference keys are currently blocked.'}
              </p>
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#F4F7FB] text-[11px] font-black uppercase text-[#102D50] border-b border-slate-200">
                  <th className="px-4 py-3">Key / Cookie</th>
                  <th className="px-4 py-3">Kind</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Purpose</th>
                  <th className="px-4 py-3">Lifetime</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {STORAGE_INVENTORY.map((item) => (
                  <tr key={item.name} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono font-bold text-[#102D50]">{item.name}</td>
                    <td className="px-4 py-3 text-slate-600">{item.kind}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          item.category === 'strictly_necessary'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-blue-100 text-blue-800'
                        }`}
                      >
                        {item.category === 'strictly_necessary' ? 'Strictly Necessary' : 'Functional'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-600">{item.purpose}</td>
                    <td className="px-4 py-3 text-slate-500">{item.lifetime}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            {onOpenCookieSettings && (
              <button
                type="button"
                onClick={onOpenCookieSettings}
                className="inline-flex items-center gap-2 rounded-xl bg-[#102D50] hover:bg-[#1769AA] px-4 py-2.5 text-xs font-extrabold text-white transition"
              >
                <SlidersHorizontal className="w-4 h-4" />
                <span>Manage Cookie Preferences</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                withdrawOptionalConsent();
                onOpenCookieSettings?.();
              }}
              className="rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 px-4 py-2.5 text-xs font-extrabold text-[#B83232] transition"
            >
              Withdraw All Optional Consent
            </button>
            <button
              type="button"
              onClick={() => onNavigate('privacy-policy')}
              className="rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-4 py-2.5 text-xs font-bold text-[#102D50] transition"
            >
              Read Privacy Policy
            </button>
          </div>
        </div>
      </section>
    );
  }

  if (page === 'sitemap') {
    const groups = [
      {
        title: 'Public College Website',
        links: [
          { label: 'Home', target: 'home' },
          { label: 'About HI-TECH College', target: 'about' },
          { label: 'Academic Departments', target: 'departments' },
          { label: 'Our Staff & Faculty Directory', target: 'our-staff' },
          { label: 'Academic Programmes', target: 'academics' },
          { label: 'Campus & Facilities', target: 'campus' },
          { label: 'Student Life & Welfare', target: 'student-life' },
          { label: 'News, Events & Circulars', target: 'news' },
          { label: 'Resources & Prospectus', target: 'resources' },
          { label: 'Contact & Directions', target: 'contact' },
        ],
      },
      {
        title: 'Admissions & Portals',
        links: [
          { label: 'Admissions Information', target: 'admissions' },
          { label: 'Online Course Application', target: 'apply' },
          { label: 'Fee Structure & Payment Guide', target: 'fees' },
          { label: 'How to Access Student Portal', target: 'portal-guide' },
          { label: 'Verify Certificate / Signature (/verify)', target: 'verify' },
        ],
      },
      {
        title: 'Governance & Compliance',
        links: [
          { label: 'Privacy Policy (ODPC 2019)', target: 'privacy-policy' },
          { label: 'Cookie & Storage Policy', target: 'cookie-policy' },
          { label: 'Terms & Academic Regulations', target: 'terms' },
          { label: 'Accessibility Statement', target: 'accessibility' },
        ],
      },
    ];

    return (
      <section className="max-w-5xl mx-auto px-4 sm:px-6 py-12 space-y-6">
        <div className="rounded-2xl bg-[#102D50] text-white p-6 sm:p-8 shadow-lg">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-[#F5EBDD]">
            <Compass className="w-4 h-4 text-amber-400" />
            <span>INSTITUTIONAL WEBSITE SITEMAP</span>
          </div>
          <h1 className="mt-3 text-2xl sm:text-3xl font-black tracking-tight">
            HI-TECH College Navigation &amp; Sitemap
          </h1>
          <p className="mt-1 text-sm text-blue-100">
            Direct index of public website pages, admissions guides, governance disclosures, and authenticated portals.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {groups.map((grp) => (
            <div key={grp.title} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-3">
              <h2 className="text-sm font-black text-[#102D50] border-b border-slate-100 pb-2">
                {grp.title}
              </h2>
              <ul className="space-y-2 text-xs">
                {grp.links.map((item) => (
                  <li key={item.target}>
                    <button
                      type="button"
                      onClick={() => onNavigate(item.target)}
                      className="text-[#1769AA] hover:text-[#102D50] hover:underline font-semibold text-left"
                    >
                      {item.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm flex flex-wrap items-center justify-between gap-4">
          <div className="text-xs text-slate-600">
            <strong className="text-[#102D50]">Authenticated Campus Portals:</strong> Student Portal, Staff Workspace, Registrar, Finance, Library &amp; Examinations.
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onSwitchToERP?.('student-login')}
              className="rounded-xl bg-[#1769AA] hover:bg-[#102D50] px-4 py-2 text-xs font-extrabold text-white transition"
            >
              Student Portal Login
            </button>
            <button
              type="button"
              onClick={() => onSwitchToERP?.('portal-login')}
              className="rounded-xl bg-[#102D50] hover:bg-[#B83232] px-4 py-2 text-xs font-extrabold text-white transition"
            >
              Staff &amp; Unified Portal Login
            </button>
          </div>
        </div>
      </section>
    );
  }

  if (page === 'not-found') {
    return (
      <section className="max-w-3xl mx-auto px-4 sm:px-6 py-16">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 sm:p-10 shadow-sm text-center space-y-5">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#F5EBDD] text-[#B83232]">
            <SearchX className="w-8 h-8" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <p className="text-xs font-black uppercase tracking-widest text-[#B83232]">
              HTTP 404 · Page Not Found
            </p>
            <h1 className="text-2xl sm:text-3xl font-black text-[#102D50] tracking-tight">
              We could not locate that HI-TECH College page
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 max-w-xl mx-auto leading-relaxed">
              The requested URL may have moved or been typed incorrectly. Use the links below or inspect the full college sitemap to continue.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="inline-flex items-center gap-2 rounded-xl bg-[#102D50] hover:bg-[#1769AA] px-5 py-2.5 text-xs font-extrabold text-white transition"
            >
              <HomeIcon className="w-4 h-4" />
              <span>Return to Home</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('sitemap')}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-5 py-2.5 text-xs font-extrabold text-[#102D50] transition"
            >
              <Compass className="w-4 h-4 text-[#1769AA]" />
              <span>View Sitemap</span>
            </button>
            <button
              type="button"
              onClick={() => onSwitchToERP?.('student-login')}
              className="inline-flex items-center gap-2 rounded-xl border border-[#1769AA] bg-blue-50 hover:bg-blue-100 px-5 py-2.5 text-xs font-extrabold text-[#102D50] transition"
            >
              <span>Student Portal Login</span>
            </button>
          </div>
        </div>
      </section>
    );
  }

  const contentMap: Record<
    'privacy-policy' | 'terms' | 'accessibility',
    { title: string; badge: string; icon: React.ReactNode; sections: Array<{ heading: string; body: string }> }
  > = {
    'privacy-policy': {
      title: 'Privacy Policy & Kenya Data Protection Notice',
      badge: 'KENYA DATA PROTECTION ACT, 2019 (ODPC COMPLIANT)',
      icon: <Lock className="w-5 h-5 text-amber-400" />,
      sections: [
        {
          heading: '1. Data Controller & Institutional Purpose',
          body: `${COLLEGE_INFO.name} (${COLLEGE_INFO.registrationNumber}) processes student, parent, staff, and applicant personal data strictly for academic admissions, instruction, statutory TVETA/KNEC/CDACC/KASNEB exam registration, tuition accounting, and campus safety.`,
        },
        {
          heading: '2. Role-Based Access & Sensitive Record Isolation',
          body: 'Having a staff or administrative dashboard does not grant access to every college record. Confidential student counselling notes, medical declarations, and private HR files are strictly segregated by role permissions and never displayed to unauthorized administrators.',
        },
        {
          heading: '3. Public Verification Privacy Minimization',
          body: 'Public verification via /verify discloses only masked holder identifiers, programme/document validity, and status. Full transcripts, national IDs, phone numbers, and fee balances are never publicly exposed.',
        },
        {
          heading: '4. Your Data Subject Rights',
          body: `Data subjects may request correction or lawful access review through the Registrar or Data Protection Desk at ${COLLEGE_INFO.contacts.email}.`,
        },
      ],
    },
    terms: {
      title: 'Portal Terms & Academic Regulations',
      badge: 'INSTITUTIONAL GOVERNANCE & CODE OF CONDUCT',
      icon: <Scale className="w-5 h-5 text-amber-400" />,
      sections: [
        {
          heading: '1. Authorized Account Usage',
          body: 'Portal credentials (Student, Parent, Lecturer, Staff, and Admin) are issued via staff-managed registration and secure activation tokens. Account sharing or credential impersonation is prohibited and logged in security audit trails.',
        },
        {
          heading: '2. Academic Integrity & Examination Security',
          body: 'All Computer-Based Tests (CBT), assignments, and project submissions are governed by college examination integrity policies, time-window validation, and institutional moderation before final Senate release.',
        },
        {
          heading: '3. Official Financial & Document Validity',
          body: 'Only fee receipts reconciled in the official Finance Ledger and transcripts bearing verifiable QR/signature codes constitute valid institutional records.',
        },
      ],
    },
    accessibility: {
      title: 'Digital Accessibility Statement',
      badge: 'WCAG 2.1 AA TARGET COMPLIANCE',
      icon: <CheckCircle2 className="w-5 h-5 text-amber-400" />,
      sections: [
        {
          heading: '1. Inclusive Academic Access',
          body: 'HI-TECH College designs its public website, student portal, and staff workspaces for keyboard navigation, high-contrast typography, responsive desktop/tablet/mobile layouts, and screen-reader semantic landmarks.',
        },
        {
          heading: '2. Examination & Learning Accommodations',
          body: 'Students requiring extra examination time or assistive accommodations should register needs with the Student Affairs & Academic Registry office ahead of scheduled assessments.',
        },
      ],
    },
  };

  const doc = contentMap[page];

  return (
    <section className="max-w-4xl mx-auto px-4 sm:px-6 py-12 space-y-6">
      <div className="rounded-2xl bg-[#102D50] text-white p-6 sm:p-8 shadow-lg">
        <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-bold text-[#F5EBDD]">
          {doc.icon}
          <span>{doc.badge}</span>
        </div>
        <h1 className="mt-3 text-2xl sm:text-3xl font-black tracking-tight">{doc.title}</h1>
        <p className="mt-2 text-xs text-blue-100">
          {COLLEGE_INFO.name} · Official Regulatory &amp; Digital Governance Disclosure
        </p>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-5">
        {doc.sections.map((sec) => (
          <div key={sec.heading} className="space-y-1.5 border-b border-slate-100 pb-4 last:border-none last:pb-0">
            <h2 className="text-sm font-black text-[#102D50] flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#1769AA]" />
              <span>{sec.heading}</span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{sec.body}</p>
          </div>
        ))}

        <div className="pt-2 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => onNavigate('verify')}
            className="rounded-xl bg-[#1769AA] hover:bg-[#102D50] px-4 py-2 text-xs font-bold text-white transition"
          >
            Public Verification (/verify)
          </button>
          <button
            type="button"
            onClick={onOpenPortalModal}
            className="rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-4 py-2 text-xs font-bold text-[#102D50] transition"
          >
            Portal Sign-In
          </button>
        </div>
      </div>
    </section>
  );
}
```


---

## `src/website/pages/Resources.tsx`

```tsx
import React, { useState } from "react";
import { DOWNLOADABLE_RESOURCES, FAQS_LIST } from "../../data/college";
import {
  Download,
  FileText,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  BookOpen,
  CheckCircle2,
  Lock,
} from "lucide-react";

interface ResourcesProps {
  onOpenPortalModal: () => void;
}

export default function Resources({ onOpenPortalModal }: ResourcesProps) {
  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [downloadSuccess, setDownloadSuccess] = useState<string | null>(null);

  const toggleFaq = (index: number) => {
    setOpenFaqIndex(openFaqIndex === index ? null : index);
  };

  const handleDownload = (title: string) => {
    setDownloadSuccess(title);
    setTimeout(() => {
      setDownloadSuccess(null);
    }, 3000);
  };

  return (
    <div className="space-y-16 pb-16">
      {/* Header Banner */}
      <div className="bg-[#0f274a] text-white py-12 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-1.5 bg-blue-900/60 border border-blue-700/60 text-blue-200 px-3 py-1 rounded-full text-xs font-semibold">
            <Download className="w-3.5 h-3.5 text-amber-300" />
            <span>Official Institutional Repository</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            Resources, Downloads & FAQs
          </h1>
          <p className="text-slate-300 text-sm max-w-2xl leading-relaxed">
            Access downloadable academic documents, official fee structures, student handbooks, and answers to common enquiries.
          </p>
        </div>
      </div>

      {/* Download Alert Notification */}
      {downloadSuccess && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="p-4 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-semibold flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Simulated download started: <strong>{downloadSuccess}</strong></span>
            </div>
            <span className="text-[10px] bg-emerald-200 px-2 py-0.5 rounded font-mono">COMPLETE</span>
          </div>
        </div>
      )}

      {/* Downloadable Documents Section */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-[#d92332]">
            Document Center
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            Official College Publications & Forms
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {DOWNLOADABLE_RESOURCES.map((res) => (
            <div
              key={res.id}
              className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm hover:border-blue-300 hover:shadow-md transition flex flex-col justify-between space-y-4"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-blue-700 bg-blue-50 px-2.5 py-0.5 rounded">
                    {res.category}
                  </span>
                  <span className="text-slate-400 font-mono text-[11px]">{res.size}</span>
                </div>

                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-lg bg-red-50 text-[#d92332] flex items-center justify-center shrink-0">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-sm text-slate-900 leading-snug">{res.title}</h3>
                    <p className="text-xs text-slate-500 mt-1">{res.description}</p>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
                <span className="text-[10px] font-mono text-slate-400 uppercase">{res.fileType} Document</span>
                <button
                  onClick={() => handleDownload(res.title)}
                  className="bg-[#153b70] hover:bg-[#0f274a] text-white text-xs font-bold px-3 py-1.5 rounded-lg transition flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Interactive FAQ Accordion */}
      <div className="bg-slate-50 py-12 border-y border-slate-200">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="text-center space-y-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#d92332]">
              Got Questions?
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              Frequently Asked Questions
            </h2>
            <p className="text-xs text-slate-500">
              Click any question below to expand the detailed answer.
            </p>
          </div>

          <div className="space-y-3">
            {FAQS_LIST.map((faq, idx) => {
              const isOpen = openFaqIndex === idx;
              return (
                <div
                  key={idx}
                  className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-sm transition"
                >
                  <button
                    onClick={() => toggleFaq(idx)}
                    className="w-full text-left p-4 sm:p-5 flex items-center justify-between gap-4 font-bold text-xs sm:text-sm text-slate-900 hover:text-[#153b70] transition"
                  >
                    <div className="flex items-center gap-3">
                      <HelpCircle className="w-4 h-4 text-blue-600 shrink-0" />
                      <span>{faq.question}</span>
                    </div>
                    {isOpen ? (
                      <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                  </button>

                  {isOpen && (
                    <div className="px-5 pb-5 pt-1 text-xs text-slate-600 leading-relaxed border-t border-slate-100 bg-slate-50/50">
                      <p>{faq.answer}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Quick Portal Action inside FAQs */}
          <div className="p-4 bg-blue-50 border border-blue-200 rounded-xl flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="text-xs text-blue-900">
              <strong>Need immediate portal access?</strong> Use your student registration number or test the live demo.
            </div>
            <button
              onClick={onOpenPortalModal}
              className="bg-[#153b70] text-white px-4 py-2 rounded-lg font-bold text-xs hover:bg-[#0f274a] transition whitespace-nowrap"
            >
              Open Student Portal Modal
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
```


---

## `src/website/pages/StudentPortalGuide.tsx`

```tsx
import React, { useState } from "react";
import {
  GraduationCap,
  Lock,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Sparkles,
  KeyRound,
  FileCheck2,
  Calendar,
  CreditCard,
  BookOpen,
  HelpCircle,
  Hash,
  ExternalLink,
} from "lucide-react";

interface StudentPortalGuideProps {
  onLaunchStudentDashboard: () => void;
  onNavigateToApply: () => void;
  onOpenPortalModal: () => void;
  onSwitchToERP: (role: string) => void;
}

export default function StudentPortalGuide({
  onLaunchStudentDashboard,
  onNavigateToApply,
  onOpenPortalModal,
  onSwitchToERP,
}: StudentPortalGuideProps) {
  const [testRegNo, setTestRegNo] = useState("HCA/STU/2026/001");
  const [lookupResult, setLookupResult] = useState<string | null>(null);

  const handleLookup = (e: React.FormEvent) => {
    e.preventDefault();
    if (testRegNo.toUpperCase().includes("STU")) {
      setLookupResult(
        `Active Student Record Found: Amina Wanjiku • Programme: BSc. Computer Science • Status: ACTIVE • Portal Enabled`
      );
    } else {
      setLookupResult(
        `Registration Number format verified: Valid HI-TECH format (HCA/<TYPE>/<YEAR>/<SEQ>). Ready for authentication.`
      );
    }
  };

  const portalSteps = [
    {
      step: 1,
      title: "Apply Online or at Admissions Office",
      description:
        "Prospective students apply through the website's Apply Online page or directly at any HI-TECH College campus. You submit your KCSE results, personal ID, and target course.",
      badge: "Stage 1",
      icon: GraduationCap,
    },
    {
      step: 2,
      title: "Automatic Reg Number Generation",
      description:
        "Once accepted by the Registrar and Admissions Office, our Central Registration Number Generator automatically assigns your official institutional number in the format HCA/STU/YYYY/SEQ (e.g., HCA/STU/2026/001).",
      badge: "Atomic ID",
      icon: Hash,
    },
    {
      step: 3,
      title: "Receive Admission Letter & Initial PIN",
      description:
        "Your official Letter of Admission contains your permanent Student Reg Number, your student email (@student.hitech.ac.ke), and a default security PIN sent via SMS.",
      badge: "Credentials",
      icon: KeyRound,
    },
    {
      step: 4,
      title: "Access Student Portal from the Website",
      description:
        "Click the red 'Student Portal' button in the top navigation header on any page of this website. Enter your Reg Number and PIN to enter your live student dashboard.",
      badge: "Instant Access",
      icon: Lock,
    },
  ];

  const portalCapabilities = [
    {
      title: "Semester Course Registration",
      desc: "Enroll in your core and elective curriculum units at the start of each trimester with immediate lecturer roster sync.",
      icon: FileCheck2,
    },
    {
      title: "Real-Time Weekly Timetable",
      desc: "View class times, physical lecture halls, computer lab assignments, and lecturer contact references.",
      icon: Calendar,
    },
    {
      title: "Online M-Pesa Fee Payments",
      desc: "Initiate instant M-Pesa STK push payments for tuition, hostel, and exams. Download official financial receipts.",
      icon: CreditCard,
    },
    {
      title: "Digital Transcripts & Grades",
      desc: "View trimester GPAs, CAT scores, and download tamper-evident official transcripts signed by the Academic Registrar.",
      icon: ShieldCheck,
    },
    {
      title: "Digital E-Library & Borrowing",
      desc: "Search over 12,000 physical books, reserve copies, read digital e-books, and monitor return due dates.",
      icon: BookOpen,
    },
    {
      title: "CBT Exam Practice & Tests",
      desc: "Take online continuous assessment tests (CATs), multiple choice quizzes, and practical code evaluations.",
      icon: Sparkles,
    },
  ];

  return (
    <div className="space-y-16 pb-16">
      {/* Header Banner */}
      <div className="bg-[#0f274a] text-white py-14 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto space-y-4">
          <div className="inline-flex items-center gap-1.5 bg-red-600/30 text-red-200 border border-red-500/40 text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider">
            <span>Student Onboarding Guide</span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
            How Students Access the HI-TECH Portal
          </h1>
          <p className="text-slate-300 text-sm max-w-3xl leading-relaxed">
            The HI-TECH College Student Portal is your all-in-one digital campus workspace. Learn how student registration numbers are issued, how to log in, and explore the complete suite of student features.
          </p>
        </div>
      </div>

      {/* Direct Interactive Test / Launcher */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="bg-gradient-to-r from-blue-900 to-[#153b70] text-white rounded-2xl p-6 sm:p-8 shadow-xl flex flex-col lg:flex-row items-center justify-between gap-6">
          <div className="space-y-2 text-center lg:text-left">
            <span className="text-xs font-bold text-amber-300 uppercase tracking-wider">
              Immediate Demo Access
            </span>
            <h2 className="text-2xl sm:text-3xl font-black">
              Try the Live Student Portal Right Now
            </h2>
            <p className="text-xs sm:text-sm text-slate-200 max-w-xl">
              Experience the student dashboard with verified test account <strong>Amina Wanjiku (HCA/STU/2026/001)</strong>. Check units, timetables, results, and fee balances with a single click.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-3 w-full lg:w-auto">
            <button
              onClick={onLaunchStudentDashboard}
              className="w-full sm:w-auto bg-[#d92332] hover:bg-[#b81d2a] text-white px-6 py-3.5 rounded-xl font-bold text-xs tracking-wide transition shadow-lg flex items-center justify-center gap-2"
            >
              <Lock className="w-4 h-4" />
              <span>Launch Live Student Portal</span>
            </button>
            <button
              onClick={onOpenPortalModal}
              className="w-full sm:w-auto bg-white/10 hover:bg-white/20 text-white border border-white/25 px-5 py-3.5 rounded-xl font-semibold text-xs transition"
            >
              Open Login Dialog
            </button>
          </div>
        </div>
      </div>

      {/* Step by Step Walkthrough */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-[#d92332]">
            Detailed Roadmap
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            From Application to Portal Access in 4 Steps
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {portalSteps.map((s) => {
            const Icon = s.icon;
            return (
              <div
                key={s.step}
                className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-3 relative flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="w-8 h-8 rounded-full bg-[#153b70] text-white flex items-center justify-center text-xs font-bold">
                      {s.step}
                    </span>
                    <span className="text-[10px] font-bold uppercase text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                      {s.badge}
                    </span>
                  </div>

                  <h3 className="font-bold text-sm text-slate-900 leading-snug">{s.title}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{s.description}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Live Reg Number Format Explanation & Tester */}
      <div className="bg-slate-50 py-12 border-y border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-6 space-y-4">
              <span className="text-xs font-bold uppercase tracking-wider text-[#d92332]">
                Institutional Architecture
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                Understanding Your Registration Number
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                HI-TECH College employs a centralized, atomic numbering standard conforming to national TVET registry guidelines:
              </p>

              <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-sm font-mono text-xs space-y-2">
                <div className="text-base font-black text-[#153b70] tracking-wide">
                  HCA / STU / 2026 / 001
                </div>
                <div className="grid grid-cols-4 gap-2 text-[11px] text-slate-500 pt-2 border-t border-slate-100">
                  <div>
                    <strong className="text-slate-800 block">HCA</strong>
                    <span>HI-TECH College</span>
                  </div>
                  <div>
                    <strong className="text-slate-800 block">STU</strong>
                    <span>Student Type</span>
                  </div>
                  <div>
                    <strong className="text-slate-800 block">2026</strong>
                    <span>Enrolment Year</span>
                  </div>
                  <div>
                    <strong className="text-slate-800 block">001</strong>
                    <span>Sequential ID</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Reg No Lookup Tester */}
            <div className="lg:col-span-6 bg-white p-6 sm:p-8 rounded-2xl border border-slate-200 shadow-sm space-y-4">
              <h3 className="font-bold text-sm text-slate-900">
                Test Student Registration Number Verification
              </h3>
              <p className="text-xs text-slate-600">
                Enter any valid student registration number below to simulate database verification:
              </p>

              <form onSubmit={handleLookup} className="space-y-3">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={testRegNo}
                    onChange={(e) => setTestRegNo(e.target.value)}
                    placeholder="e.g. HCA/STU/2026/001"
                    className="flex-1 px-3.5 py-2.5 rounded-lg border border-slate-300 text-xs font-mono uppercase focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <button
                    type="submit"
                    className="bg-[#153b70] text-white px-4 py-2.5 rounded-lg text-xs font-bold hover:bg-[#0f274a] transition"
                  >
                    Verify
                  </button>
                </div>

                {lookupResult && (
                  <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-lg font-medium flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{lookupResult}</span>
                  </div>
                )}
              </form>

              <div className="pt-2 text-xs text-slate-500 flex items-center justify-between">
                <span>Want to see how numbers are issued?</span>
                <button
                  onClick={() => onSwitchToERP("generator")}
                  className="text-blue-700 font-bold hover:underline flex items-center gap-1"
                >
                  <span>Open Central Generator</span>
                  <ExternalLink className="w-3 h-3" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* What You Can Do in the Portal */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-[#d92332]">
            Comprehensive Student Features
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            What Can You Do Inside the Student Portal?
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {portalCapabilities.map((cap, idx) => {
            const Icon = cap.icon;
            return (
              <div
                key={idx}
                className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-3 hover:border-blue-300 transition"
              >
                <div className="w-10 h-10 rounded-lg bg-blue-50 text-[#153b70] flex items-center justify-center font-bold">
                  <Icon className="w-5 h-5 text-blue-700" />
                </div>
                <h3 className="font-bold text-sm text-slate-900">{cap.title}</h3>
                <p className="text-xs text-slate-600 leading-relaxed">{cap.desc}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Bottom CTA */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6">
        <div className="bg-[#0f274a] text-white p-8 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-6 text-center sm:text-left">
          <div className="space-y-1">
            <h3 className="text-xl font-bold">Don't Have a Student Account Yet?</h3>
            <p className="text-xs text-slate-300">
              Apply online for the 2026 academic intake and receive your official registration credentials.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={onNavigateToApply}
              className="bg-[#d92332] hover:bg-[#b81d2a] text-white px-6 py-3 rounded-lg font-bold text-xs tracking-wide transition shadow-md"
            >
              Apply Online Now
            </button>
            <button
              onClick={onLaunchStudentDashboard}
              className="bg-white/10 hover:bg-white/20 text-white border border-white/20 px-5 py-3 rounded-lg font-semibold text-xs transition"
            >
              Demo Login
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
```


---

## `vite.config.ts`

```typescript
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
```
