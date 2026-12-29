import 'dotenv/config';
import http from 'node:http';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { uploadMalwareGuard } from './server/lib/malwareScan.ts';
import { createServer as createViteServer } from 'vite';
import staffRoutes from './server/modules/staff/staff.routes.ts';
import usersRoutes from './server/modules/users/users.routes.ts';
import documentsRoutes from './server/modules/documents/documents.routes.ts';
import registrationRoutes from './server/modules/registration/registration.routes.ts';
import authRoutes from './server/modules/auth/auth.routes.ts';
import mfaRoutes from './server/modules/mfa/mfa.routes.ts';
import accountRoutes from './server/modules/account/account.routes.ts';
import notificationsRoutes from './server/modules/notifications/notifications.routes.ts';
import collegeConnectRoutes from './server/modules/college-connect/collegeConnect.routes.ts';
import { attachCollegeConnectWebSocket } from './server/modules/college-connect/collegeConnect.ws.ts';
import learningCommunicationRoutes from './server/modules/learning-communication/learningCommunication.routes.ts';
import { attachLearningCommunicationWebSocket } from './server/modules/learning-communication/learningCommunication.socket.ts';
import signaturesRoutes from './server/modules/signatures/signatures.routes.ts';
import sisRoutes from './server/modules/sis/sis.routes.ts';
import platformRoutes, {
  studentAcademicRoutes as platformStudentAcademicRoutes,
} from './server/modules/platform/platform.routes.ts';
import publicWebsiteRoutes from './server/modules/website/public.routes.ts';
import websiteCmsRoutes from './server/modules/website/website.routes.ts';
import admissionsRoutes from './server/modules/admissions/admissions.routes.ts';
import studentActivationRoutes from './server/modules/admissions/student-activation.routes.ts';
import studentOnboardingRoutes from './server/modules/student-onboarding/student-onboarding.routes.ts';
import studentEnrolmentRoutes, {
  studentAdmissionsStatusRouter,
} from './server/modules/student-enrolment/student-enrolment.routes.ts';
import studentDashboardRoutes from './server/modules/student-dashboard/student-dashboard.routes.ts';
import executiveRoutes from './server/modules/executive/executive.routes.ts';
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
import { studentExamPdfRoutes, staffExamPdfRoutes } from './server/modules/exams/pdf/examPdf.routes.ts';
import { attachExamMessagingWebSocket } from './server/modules/exams/secure/examMessagingWs.ts';
import {
  mpesaWebhookRoutes,
  staffFinanceRoutes,
  studentFeesRoutes,
} from './server/modules/finance/finance.routes.ts';
import {
  financeManagementRoutes,
  studentFinanceSummaryRoutes,
} from './server/modules/finance-management/finance-management.routes.ts';
import { studentFinanceRoutes } from './server/modules/student-finance/student-finance.routes.ts';
import { studentAcademicRoutes } from './server/modules/student/studentAcademic.routes.ts';
import portalCapabilitiesRoutes from './server/modules/portal/capabilities.routes.ts';
import portalNavigationRoutes from './server/modules/portal/navigation.routes.ts';
import stakeholderRoutes from './server/modules/portal/stakeholder.routes.ts';
import examTimetableRoutes from './server/modules/exams/timetable/examTimetable.routes.ts';
import examRemarkRoutes from './server/modules/exams/remarks/examRemark.routes.ts';
import {
  academicCertificationRoutes,
  adminCertificationRoutes,
  candidateCertificationRoutes,
  examAdminRoutes,
  examCreditRoutes,
  invigilatorRoutes,
  publicCertVerifyRoutes,
} from './server/modules/certification/certification.routes.ts';
import { initializeDatabase, isPostgresConfigured } from './src/db/index.ts';
import { ensurePostgresSeeded } from './server/lib/pg-sync.ts';
import { enforceAccountSecurityGate } from './server/middleware/auth.ts';
import publicChatbotRoutes from './server/modules/ai/chatbot.routes.ts';
import aiAssistantRoutes from './server/modules/ai-assistant/ai-assistant.routes.ts';
import newspaperRoutes from './server/modules/newspaper/newspaper.routes.ts';
import parentPortalRoutes from './server/modules/parent-portal/parent-portal.routes.ts';
import sisManagementRoutes, {
  publicStudentIdVerifyRouter,
} from './server/modules/student-information/student-information.routes.ts';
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
import { taskCentreRoutes } from './server/modules/tasks/taskCentre.routes.ts';
import procurementRoutes from './server/modules/procurement/procurement.routes.ts';
import inventoryRoutes from './server/modules/inventory/inventory.routes.ts';
import assetsRoutes from './server/modules/assets/assets.routes.ts';
import backupRoutes from './server/modules/backup/backup.routes.ts';
import { taskBackgroundJobsService } from './server/modules/tasks/taskBackgroundJobs.service.ts';
import hrRoutes from './server/modules/hr/hr.routes.ts';
import libraryRoutes from './server/modules/library/library.routes.ts';
import hostelsRoutes from './server/modules/hostels/hostels.routes.ts';
import campusServicesRoutes from './server/modules/campus-services/campusServices.routes.ts';
import communityRoutes from './server/modules/community/community.routes.ts';
import qualityRoutes from './server/modules/quality/quality.routes.ts';
import supportRoutes from './server/modules/support/support.routes.ts';
import operationsRoutes from './server/modules/operations/operations.routes.ts';
import workflowRoutes from './server/modules/workflows/workflow.routes.ts';
import { startBackupScheduler } from './server/modules/backup/backup.service.ts';
import { startWorkflowScheduler } from './server/modules/workflows/workflow.scheduler.ts';
import { checkProductionConfig, publicErrorMessage, resolveTrustProxy, securityHeaders } from './server/lib/productionGuards.ts';
import { saveDb, getDb } from './server/data/store.ts';
import { securityRoutes } from './server/modules/security/security.routes.ts';
import { createConfiguredCalendarRouter } from './server/modules/calendar/calendar.store.ts';
import { createCollegeEventsRouter } from './server/modules/college-events/events.api.index.ts';
import academicCalendarRoutes from './server/modules/academic-calendar/academic-calendar.routes.ts';
import timetableRoutes from './server/modules/timetable/timetable.routes.ts';
import schedulingRoutes from './server/modules/scheduling/scheduling.routes.ts';
import attendanceRoutes from './server/modules/attendance/attendance.routes.ts';
import { createConfiguredLearningRouter } from './server/modules/learning/learning.setup.ts';
import { createConfiguredAcademicCatalogueRouter } from './server/modules/academic-catalogue/academic-catalogue.setup.ts';
import careerRoutes, { publicCareerRouter } from './server/modules/career/career.routes.ts';
import competencyRoutes from './server/modules/competency/competency.routes.ts';
import digitalLibraryRoutes from './server/modules/digital-library/digital-library.routes.ts';
import assessmentRoutes from './server/modules/assessment/assessment.routes.ts';
import aiLearningRoutes from './server/modules/ai-learning/ai-learning.routes.ts';
import lecturerStudioRoutes from './server/modules/lecturer-studio/lecturer-studio.routes.ts';
import aiMarkingRoutes from './server/modules/exams/aiMarking.routes.ts';
import examinationOperationsRoutes from './server/modules/examinations/examination.operations.routes.ts';
import aiRoutes from './server/modules/ai/ai.routes.ts';
import receptionRoutes from './server/modules/reception/reception.routes.ts';
import integrationRoutes from './server/modules/integrations/integration.routes.ts';
import studentReferralsRoutes from './server/modules/referrals/student-referrals.routes.ts';
import referralsPortalRoutes from './server/modules/referrals/referrals.portal-routes.ts';
import recruitmentRoutes from './server/modules/recruitment/recruitment.routes.ts';

async function startServer() {
  const app = express();
  const server = http.createServer(app);
  const PORT = Number(process.env.PORT ?? 3000);
  const isProd = process.env.NODE_ENV === 'production';
  const serverStartedAt = new Date().toISOString();

  // Fail fast on unsafe production configuration; log everything else loudly.
  const configIssues = checkProductionConfig();
  for (const issue of configIssues) console[issue.level === 'error' ? 'error' : 'warn'](`[config:${issue.level}] ${issue.message}`);
  if (configIssues.some((i) => i.level === 'error')) throw new Error('Unsafe production configuration; see [config:error] messages above.');

  app.disable('x-powered-by');
  app.set('trust proxy', resolveTrustProxy(process.env.TRUST_PROXY));
  app.use(securityHeaders());
  app.use('/activate-student', (_req, res, next) => {
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    next();
  });

  // Initialize database (Cloud SQL or regular PostgreSQL)
  if (isPostgresConfigured()) {
    try {
      await initializeDatabase();
      console.log('Database initialized successfully');
    } catch (err) {
      console.error('Database initialization failed:', err);
      if (isProd) throw err;
    }
  }

  // Base64 document uploads need a large body; tune with JSON_BODY_LIMIT (e.g. 12mb) once upload sizes are known.
  app.use(express.json({ limit: process.env.JSON_BODY_LIMIT || '35mb' }));
  app.use('/api', uploadMalwareGuard());

  // Healthcheck
  app.get('/api/health', (_req, res) => {
    const databaseConfigured = isPostgresConfigured();
    res.json({
      success: true,
      status: 'ok',
      service: 'hi-tech-college-portal',
      uptimeSeconds: Math.floor(process.uptime()),
      startedAt: serverStartedAt,
      timestamp: new Date().toISOString(),
      storage: databaseConfigured ? 'postgres' : 'local',
      databaseConfigured,
    });
  });

  app.get('/api/ready', async (_req, res) => {
    if (!isPostgresConfigured()) {
      res.json({ success: true, status: 'ready', storage: 'local' });
      return;
    }

    try {
      await initializeDatabase();
      res.json({ success: true, status: 'ready', storage: 'postgres' });
    } catch (err) {
      console.error('Readiness check failed:', err);
      res.status(503).json({
        success: false,
        status: 'not_ready',
        code: 'DATABASE_NOT_READY',
        error: 'Database is unavailable.',
      });
    }
  });

  // Lazy store hydration on first incoming API request
  app.use('/api', async (req, res, next) => {
    if (req.path !== '/health' && isPostgresConfigured()) {
      try {
        await ensurePostgresSeeded();
      } catch (err) {
        console.error('Lazy Cloud SQL seed/hydration warning:', err);
        if (isProd) {
          res.status(503).json({
            success: false,
            code: 'DATABASE_NOT_READY',
            error: 'Database services are temporarily unavailable.',
          });
          return;
        }
      }
    }
    next();
  });

  // Enforce mandatory first-login password change & email verification on all protected APIs
  app.use('/api', enforceAccountSecurityGate);

  // Backend API Modules
  app.use('/api/public/events', publicEventsRoutes);
  app.use('/api/public/chatbot', publicChatbotRoutes);
  app.use('/api/public/verify-student-id', publicStudentIdVerifyRouter);
  app.use('/api/ai-assistant', aiAssistantRoutes);
  app.use('/api/newspaper', newspaperRoutes);
  app.use('/api/public/careers', publicCareerRouter);
  app.use('/api/public', publicWebsiteRoutes);
  app.use('/api/website', websiteCmsRoutes);
  app.use('/api/events', staffEventsRoutes);
  app.use('/api/admissions', admissionsRoutes);
  app.use('/api/student-activation', studentActivationRoutes);
  app.use('/api/student-onboarding', studentOnboardingRoutes);
  app.use('/api/student-enrolment', studentEnrolmentRoutes);
  app.use('/api/student-admissions-status', studentAdmissionsStatusRouter);
  app.use('/api/student-dashboard', studentDashboardRoutes);
  app.use('/api/executive', executiveRoutes);
  app.use('/api/auth', authRoutes);
  app.use('/api/mfa', mfaRoutes);
  app.use('/api/account', accountRoutes);
  app.use('/api/notifications', notificationsRoutes);
  app.use('/api/college-connect', collegeConnectRoutes);
  app.use('/api/learning-communication', learningCommunicationRoutes);
  app.use('/api/staff', staffRoutes);
  app.use('/api/users', usersRoutes);
  app.use('/api/portal/navigation', portalNavigationRoutes);
  app.use('/api/portal', portalCapabilitiesRoutes);
  app.use('/api/portal/stakeholder', stakeholderRoutes);
  app.use('/api/parent-portal', parentPortalRoutes);
  app.use('/api/documents', documentsRoutes);
  app.use('/api/signatures', signaturesRoutes);
  app.use('/api/registrations', registrationRoutes);
  app.use('/api/sis', sisRoutes);
  app.use('/api/sis-management', sisManagementRoutes);
  app.use('/api/platform', platformRoutes);
  app.use('/api/teaching', teachingRoutes);
  app.use('/api/absence', absenceRoutes);
  app.use('/api/student/academic', teachingStudentAcademicRoutes);
  app.use('/api/student/academic', platformStudentAcademicRoutes);
  app.use('/api/management', managementRoutes);
  app.use('/api/student/exam-sessions', studentSecureExamRoutes);
  app.use('/api/student/exam-pdfs', studentExamPdfRoutes);
  app.use('/api/exams/pdf', staffExamPdfRoutes);
  app.use('/api/exams/supervisor', supervisorSecureExamRoutes);
  app.use('/api/exams/timetable', examTimetableRoutes);
  app.use('/api/exams/remarks', examRemarkRoutes);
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
  app.use('/api/finance-management', financeManagementRoutes);
  app.use('/api/student-finance', studentFinanceSummaryRoutes);
  app.use('/api/student-finance', studentFinanceRoutes);
  app.use('/api/qr-codes', qrCodesRouter);
  app.use('/api/awarding-bodies', awardingBodiesRoutes);
  app.use('/api/qualifications', qualificationsRoutes);
  app.use('/api/student-qualifications', studentQualificationsRoutes);
  const configuredLearningRouter = createConfiguredLearningRouter();
  app.use('/api/lms', configuredLearningRouter);
  app.use('/api/learning', learningRoutes);
  app.use('/api/learning', configuredLearningRouter);
  app.use('/api/certification', certificationFrameworkRoutes);
  app.use('/api/skills', skillsRoutes);
  app.use('/api/exam-engine', examEngineExtensionsRoutes);
  app.use('/api/ai-assessment', aiAssessmentRoutes);
  app.use('/api/analytics', analyticsRoutes);
  app.use('/api/interventions', interventionsRoutes);
  app.use('/api/task-centre', taskCentreRoutes);
  app.use('/api/hr', hrRoutes);
  app.use('/api/library', libraryRoutes);
  app.use('/api/hostels', hostelsRoutes);
  app.use('/api/campus-services', campusServicesRoutes);
  app.use('/api/community', communityRoutes);
  app.use('/api/quality', qualityRoutes);
  app.use('/api/support', supportRoutes);
  app.use('/api/operations', operationsRoutes);
  app.use('/api/procurement', procurementRoutes);
  app.use('/api/inventory', inventoryRoutes);
  app.use('/api/assets', assetsRoutes);
  app.use('/api/backup', backupRoutes);
  app.use('/api/integrations', integrationRoutes);
  app.use('/api/referrals', studentReferralsRoutes);
  app.use('/api', referralsPortalRoutes);
  app.use('/api/recruitment', recruitmentRoutes);
  app.use('/api/security', securityRoutes);
  app.use('/api/workflows', workflowRoutes);
  app.use('/api/calendar', createConfiguredCalendarRouter());
  app.use('/api/academic-calendar', academicCalendarRoutes);
  app.use('/api/timetable', timetableRoutes);
  app.use('/api/scheduling', schedulingRoutes);
  app.use('/api/attendance', attendanceRoutes);
  app.use('/api/academic-catalogue', createConfiguredAcademicCatalogueRouter());
  app.use('/api/careers', careerRoutes);
  app.use('/api/competency', competencyRoutes);
  app.use('/api/digital-library', digitalLibraryRoutes);
  app.use('/api/assessments', assessmentRoutes);
  app.use('/api/ai-learning', aiLearningRoutes);
  app.use('/api/lecturer-studio', lecturerStudioRoutes);
  app.use('/api/exams/ai-marking', aiMarkingRoutes);
  app.use('/api/examinations', examinationOperationsRoutes);
  app.use('/api/ai', aiRoutes);
  app.use('/api/reception', receptionRoutes);
  app.use('/api/college-events', createCollegeEventsRouter());

  // Explicit 404 for unknown API paths so HTML fallback never masks missing routes
  app.use('/api', (_req, res) => {
    res.status(404).json({ success: false, error: 'API endpoint not found.' });
  });

  // Structured API error handler
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const pgCode =
      (err as { code?: unknown; cause?: { code?: unknown } } | null)?.code ??
      (err as { cause?: { code?: unknown } } | null)?.cause?.code;
    if (pgCode === '42P01' || pgCode === 'SCHEMA_NOT_SYNCED') {
      const detail =
        (err as { cause?: { message?: unknown }; message?: unknown } | null)?.cause?.message ??
        (err as { message?: unknown } | null)?.message ??
        'Missing database relation';
      console.warn('Database schema not synced:', String(detail));
      if (res.headersSent) return;
      res.status(503).json({
        success: false,
        code: 'SCHEMA_NOT_SYNCED',
        error: 'This feature is temporarily unavailable because its database tables have not been provisioned yet.',
      });
      return;
    }
    console.error('Unhandled API error:', err);
    if (res.headersSent) return;
    res.status(500).json({ success: false, error: publicErrorMessage(err) });
  });

  if (!isProd) {
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    if (hmrDisabled) {
      app.use((req, res, next) => {
        if (req.path === '/@vite/client') {
          const noopTransport = [
            'const sheetsMap = new Map();',
            'export const createHotContext = () => ({ data: {}, accept() {}, acceptExports() {}, dispose() {}, prune() {}, invalidate() {}, on() {}, off() {}, send() {} });',
            'export function updateStyle(id, content) {',
            '  if (typeof document === "undefined") return;',
            '  let style = sheetsMap.get(id);',
            '  if (!style) {',
            '    style = document.createElement("style");',
            '    style.setAttribute("type", "text/css");',
            '    style.setAttribute("data-vite-dev-id", id);',
            '    style.textContent = content;',
            '    document.head.appendChild(style);',
            '    sheetsMap.set(id, style);',
            '  } else if (style.textContent !== content) {',
            '    style.textContent = content;',
            '  }',
            '}',
            'export function removeStyle(id) {',
            '  const style = sheetsMap.get(id);',
            '  if (style) {',
            '    style.remove();',
            '    sheetsMap.delete(id);',
            '  }',
            '}',
            'export const injectQuery = (url) => url;',
            '',
          ].join('\n');
          res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store');
          res.status(200).send(noopTransport);
          return;
        }
        next();
      });
    }
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: hmrDisabled ? false : true,
        ws: hmrDisabled ? false : undefined,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    // Hashed build assets can be cached for a year; index.html must always revalidate.
    app.use('/assets', express.static(path.join(distDir, 'assets'), { immutable: true, maxAge: '365d' }));
    app.use(express.static(distDir, { maxAge: 0 }));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // Server-authoritative expiry sweep for active exam sessions & overdue task escalations
  setInterval(() => {
    try {
      secureExamService.expireActiveSessions();
    } catch {
      // Ignore transient sweep errors
    }
  }, 60_000).unref();

  taskBackgroundJobsService.startTaskBackgroundJobs();
  startWorkflowScheduler();
  startBackupScheduler();

  attachExamMessagingWebSocket(server);
  attachCollegeConnectWebSocket(server);
  attachLearningCommunicationWebSocket(server);

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`HI-TECH College full-stack portal listening on http://0.0.0.0:${PORT}`);
  });

  // Graceful shutdown: stop accepting connections and flush the local store before the host kills us.
  let shuttingDown = false;
  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`${signal} received, shutting down...`);
    try { saveDb(getDb()); } catch (err) { console.error('Final store flush failed:', err); }
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 10_000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

startServer().catch((err) => {
  console.error('Failed to start HI-TECH College server:', err);
  process.exit(1);
});
