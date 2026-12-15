import crypto from 'node:crypto';
import { Router, type NextFunction, type Request, type Response } from 'express';
import {
  requireAuth,
  requirePermission,
  requirePortalAuth,
} from '../../middleware/auth.ts';
import { STAFF_PERMISSIONS } from '../staff/staff.permissions.ts';
import { getDb, saveDb, type ExamWorkspaceState } from '../../data/store.ts';
import { db as pgDb, isPostgresConfigured } from '../../../src/db/index.ts';
import { studentProfiles } from '../../../src/db/schema.ts';
import {
  CertificationHttpError,
  certificationService,
  type CertificationActor,
} from './certification.service.ts';

function handleError(res: Response, err: unknown): void {
  if (err instanceof CertificationHttpError) {
    res.status(err.statusCode).json({ success: false, error: err.message });
    return;
  }
  const message = err instanceof Error ? err.message : 'Unexpected certification platform error.';
  res.status(500).json({ success: false, error: message });
}

function getStaffActor(req: Request): CertificationActor {
  if (!req.staffUser) {
    throw new CertificationHttpError(401, 'Authenticated staff session required.');
  }
  return {
    id: req.staffUser.id,
    name: req.staffUser.fullName,
    role: req.staffUser.role,
  };
}

function resolveCandidateIdentity(req: Request): {
  id: string;
  studentRegNo: string;
  studentName: string;
} {
  if (req.portalUser) {
    const regNo = (req.portalUser.registrationNumber || req.portalUser.uid).toUpperCase();
    const requestedReg = typeof req.query.studentRegNo === 'string'
      ? req.query.studentRegNo.trim().toUpperCase()
      : undefined;
    if (
      req.portalUser.primaryRole.toUpperCase() === 'STUDENT' &&
      requestedReg &&
      requestedReg !== regNo
    ) {
      throw new CertificationHttpError(
        403,
        'Candidates can only access their own learning, credit, exam, and certificate records.'
      );
    }
    return {
      id: req.portalUser.uid,
      studentRegNo: regNo,
      studentName: req.portalUser.fullName,
    };
  }
  if (req.staffUser) {
    return {
      id: req.staffUser.id,
      studentRegNo: req.staffUser.id,
      studentName: req.staffUser.fullName,
    };
  }
  throw new CertificationHttpError(401, 'Candidate authentication required.');
}

// ============================================================================
// 1. ADMIN PORTAL ANALYTICS, CANDIDATES & PROGRESSION (/api/admin)
// ============================================================================
export const adminCertificationRoutes = Router();
adminCertificationRoutes.use(requireAuth);

adminCertificationRoutes.get('/analytics', (_req, res) => {
  try {
    res.json({ success: true, data: certificationService.getAdminAnalytics() });
  } catch (err) {
    handleError(res, err);
  }
});

adminCertificationRoutes.get(
  '/candidates',
  requirePermission(
    STAFF_PERMISSIONS.USERS_VIEW,
    STAFF_PERMISSIONS.STUDENTS_VIEW,
    STAFF_PERMISSIONS.EXAMINATIONS_MANAGE
  ),
  (_req, res) => {
    try {
      res.json({ success: true, data: certificationService.listCandidates() });
    } catch (err) {
      handleError(res, err);
    }
  }
);

adminCertificationRoutes.get(
  '/candidates/:regNo',
  requirePermission(
    STAFF_PERMISSIONS.USERS_VIEW,
    STAFF_PERMISSIONS.STUDENTS_VIEW,
    STAFF_PERMISSIONS.EXAMINATIONS_MANAGE
  ),
  (req, res) => {
    try {
      const regNo = decodeURIComponent(String(req.params.regNo || ''));
      res.json({ success: true, data: certificationService.getCandidateDetail(regNo) });
    } catch (err) {
      handleError(res, err);
    }
  }
);

adminCertificationRoutes.post(
  '/candidates/import',
  requirePermission(
    STAFF_PERMISSIONS.USERS_CREATE,
    STAFF_PERMISSIONS.REGISTRATION_MANAGE,
    STAFF_PERMISSIONS.ADMISSIONS_MANAGE
  ),
  (req, res) => {
    try {
      const data = certificationService.enrollOrImportCandidates(
        req.body || {},
        getStaffActor(req)
      );
      res.status(201).json({ success: true, data });
    } catch (err) {
      handleError(res, err);
    }
  }
);

adminCertificationRoutes.get('/progressions', (_req, res) => {
  try {
    res.json({ success: true, data: certificationService.listProgressions() });
  } catch (err) {
    handleError(res, err);
  }
});

adminCertificationRoutes.post(
  '/progressions/:regNo/recompute',
  requirePermission(
    STAFF_PERMISSIONS.EXAMINATIONS_MANAGE,
    STAFF_PERMISSIONS.RESULTS_APPROVE,
    STAFF_PERMISSIONS.REGISTRATION_MANAGE
  ),
  (req, res) => {
    try {
      const regNo = decodeURIComponent(String(req.params.regNo || ''));
      const data = certificationService.recomputeProgression(regNo, getStaffActor(req));
      res.json({ success: true, data });
    } catch (err) {
      handleError(res, err);
    }
  }
);

// ============================================================================
// 2. ACADEMIC STRUCTURE: DEPARTMENTS, PROGRAMMES, MODULES, CLASSES (/api/academic)
// ============================================================================
export const academicCertificationRoutes = Router();
academicCertificationRoutes.use(requireAuth);

academicCertificationRoutes.get('/catalog', (_req, res) => {
  try {
    res.json({ success: true, data: certificationService.getAcademicCatalog() });
  } catch (err) {
    handleError(res, err);
  }
});

academicCertificationRoutes.post(
  '/departments',
  requirePermission(
    STAFF_PERMISSIONS.USERS_CREATE,
    STAFF_PERMISSIONS.ACADEMICS_VIEW,
    STAFF_PERMISSIONS.EXAMINATIONS_MANAGE
  ),
  (req, res) => {
    try {
      const data = certificationService.createDepartment(req.body || {}, getStaffActor(req));
      res.status(201).json({ success: true, data });
    } catch (err) {
      handleError(res, err);
    }
  }
);

academicCertificationRoutes.post(
  '/programmes',
  requirePermission(
    STAFF_PERMISSIONS.USERS_CREATE,
    STAFF_PERMISSIONS.ACADEMICS_VIEW,
    STAFF_PERMISSIONS.EXAMINATIONS_MANAGE
  ),
  (req, res) => {
    try {
      const data = certificationService.createProgramme(req.body || {}, getStaffActor(req));
      res.status(201).json({ success: true, data });
    } catch (err) {
      handleError(res, err);
    }
  }
);

academicCertificationRoutes.post(
  '/periods',
  requirePermission(STAFF_PERMISSIONS.EXAMINATIONS_MANAGE, STAFF_PERMISSIONS.REGISTRATION_MANAGE),
  (req, res) => {
    try {
      const data = certificationService.createAcademicPeriod(req.body || {}, getStaffActor(req));
      res.status(201).json({ success: true, data });
    } catch (err) {
      handleError(res, err);
    }
  }
);

academicCertificationRoutes.post(
  '/modules',
  requirePermission(STAFF_PERMISSIONS.EXAMINATIONS_MANAGE, STAFF_PERMISSIONS.TEACHING_MANAGE),
  (req, res) => {
    try {
      const data = certificationService.createModule(req.body || {}, getStaffActor(req));
      res.status(201).json({ success: true, data });
    } catch (err) {
      handleError(res, err);
    }
  }
);

academicCertificationRoutes.post(
  '/classes',
  requirePermission(STAFF_PERMISSIONS.EXAMINATIONS_MANAGE, STAFF_PERMISSIONS.REGISTRATION_MANAGE),
  (req, res) => {
    try {
      const data = certificationService.createClassCohort(req.body || {}, getStaffActor(req));
      res.status(201).json({ success: true, data });
    } catch (err) {
      handleError(res, err);
    }
  }
);

academicCertificationRoutes.post(
  '/module-assignments',
  requirePermission(
    STAFF_PERMISSIONS.EXAMINATIONS_MANAGE,
    STAFF_PERMISSIONS.REGISTRATION_MANAGE,
    STAFF_PERMISSIONS.TEACHING_MANAGE
  ),
  (req, res) => {
    try {
      const data = certificationService.assignModulesToStudentOrClass(
        req.body || {},
        getStaffActor(req)
      );
      res.status(201).json({ success: true, data });
    } catch (err) {
      handleError(res, err);
    }
  }
);

academicCertificationRoutes.post(
  '/lecturer-allocations',
  requirePermission(STAFF_PERMISSIONS.EXAMINATIONS_MANAGE, STAFF_PERMISSIONS.TEACHING_MANAGE),
  (req, res) => {
    try {
      const data = certificationService.allocateLecturer(req.body || {}, getStaffActor(req));
      res.status(201).json({ success: true, data });
    } catch (err) {
      handleError(res, err);
    }
  }
);

// ============================================================================
// 3. EXAMINATION CREDIT WALLET & IMMUTABLE LEDGER (/api/exam-credits)
// ============================================================================
export const examCreditRoutes = Router();
examCreditRoutes.use(requireAuth);

examCreditRoutes.get('/overview', (_req, res) => {
  try {
    res.json({ success: true, data: certificationService.listCreditOverview() });
  } catch (err) {
    handleError(res, err);
  }
});

examCreditRoutes.get('/alerts', (_req, res) => {
  try {
    res.json({ success: true, data: certificationService.getLowCreditAlerts() });
  } catch (err) {
    handleError(res, err);
  }
});

examCreditRoutes.post(
  '/packages',
  requirePermission(STAFF_PERMISSIONS.CREDITS_MANAGE),
  (req, res) => {
    try {
      const data = certificationService.createCreditPackage(req.body || {}, getStaffActor(req));
      res.status(201).json({ success: true, data });
    } catch (err) {
      handleError(res, err);
    }
  }
);

examCreditRoutes.post(
  '/allocate',
  requirePermission(STAFF_PERMISSIONS.CREDITS_MANAGE),
  (req, res) => {
    try {
      const data = certificationService.allocateCredits(req.body || {}, getStaffActor(req));
      res.status(201).json({ success: true, data });
    } catch (err) {
      handleError(res, err);
    }
  }
);

examCreditRoutes.post(
  '/reserve',
  requirePermission(STAFF_PERMISSIONS.CREDITS_MANAGE, STAFF_PERMISSIONS.INVIGILATE_SESSIONS),
  (req, res) => {
    try {
      const data = certificationService.reserveCredits(req.body || {}, getStaffActor(req));
      res.status(201).json({ success: true, data });
    } catch (err) {
      handleError(res, err);
    }
  }
);

examCreditRoutes.post(
  '/commit',
  requirePermission(STAFF_PERMISSIONS.CREDITS_MANAGE, STAFF_PERMISSIONS.INVIGILATE_SESSIONS),
  (req, res) => {
    try {
      const data = certificationService.commitReservedCredits(req.body || {}, getStaffActor(req));
      res.json({ success: true, data });
    } catch (err) {
      handleError(res, err);
    }
  }
);

examCreditRoutes.post(
  '/refund',
  requirePermission(STAFF_PERMISSIONS.CREDITS_MANAGE),
  (req, res) => {
    try {
      const data = certificationService.refundCredits(req.body || {}, getStaffActor(req));
      res.status(201).json({ success: true, data });
    } catch (err) {
      handleError(res, err);
    }
  }
);

examCreditRoutes.post(
  '/adjustments',
  requirePermission(STAFF_PERMISSIONS.CREDITS_MANAGE),
  (req, res) => {
    try {
      const data = certificationService.requestCreditAdjustment(
        req.body || {},
        getStaffActor(req)
      );
      res.status(201).json({ success: true, data });
    } catch (err) {
      handleError(res, err);
    }
  }
);

examCreditRoutes.post(
  '/adjustments/:txId/approve',
  requirePermission(STAFF_PERMISSIONS.CREDITS_APPROVE),
  (req, res) => {
    try {
      const decision = req.body?.decision === 'REJECTED' ? 'REJECTED' : 'APPROVED';
      const data = certificationService.approveCreditAdjustment(
        String(req.params.txId),
        decision,
        getStaffActor(req)
      );
      res.json({ success: true, data });
    } catch (err) {
      handleError(res, err);
    }
  }
);

function requireExamBankAccess(req: Request, res: Response, next: NextFunction): void {
  if (req.portalUser?.primaryRole?.toUpperCase() === 'STUDENT') {
    res.status(403).json({
      success: false,
      error: 'Candidates cannot access the confidential question bank or examination administration.',
    });
    return;
  }
  const user = req.staffUser;
  if (!user) {
    res.status(401).json({ success: false, error: 'Authentication required.' });
    return;
  }
  const perms = user.permissions || [];
  const hasExamBankPerm =
    perms.includes(STAFF_PERMISSIONS.EXAMINATIONS_MANAGE) ||
    perms.includes(STAFF_PERMISSIONS.RESULTS_MANAGE) ||
    perms.includes(STAFF_PERMISSIONS.RESULTS_APPROVE);
  const isInvigilatorOnly =
    String(user.role).toUpperCase() === 'INVIGILATOR' ||
    (perms.includes(STAFF_PERMISSIONS.INVIGILATE_SESSIONS) && !hasExamBankPerm);
  if (isInvigilatorOnly || !hasExamBankPerm) {
    res.status(403).json({
      success: false,
      error: 'Access denied: Examination Administration requires academic/exam management privileges.',
    });
    return;
  }
  next();
}

function buildQuestionFilters(req: Request) {
  return {
    examBody: typeof req.query.examBody === 'string' && req.query.examBody !== 'ALL' ? req.query.examBody : undefined,
    departmentId: typeof req.query.departmentId === 'string' && req.query.departmentId !== 'ALL' ? req.query.departmentId : undefined,
    programmeId: typeof req.query.programmeId === 'string' && req.query.programmeId !== 'ALL' ? req.query.programmeId : undefined,
    moduleCode: typeof req.query.moduleCode === 'string' && req.query.moduleCode !== 'ALL' ? req.query.moduleCode : undefined,
    topic: typeof req.query.topic === 'string' && req.query.topic !== 'ALL' ? req.query.topic : undefined,
    topicId: typeof req.query.topicId === 'string' && req.query.topicId !== 'ALL' ? req.query.topicId : undefined,
    questionType: typeof req.query.questionType === 'string' && req.query.questionType !== 'ALL' ? req.query.questionType : undefined,
    difficulty: typeof req.query.difficulty === 'string' && req.query.difficulty !== 'ALL' ? req.query.difficulty : undefined,
    status: typeof req.query.status === 'string' && req.query.status !== 'ALL' ? req.query.status : undefined,
    authorId: typeof req.query.authorId === 'string' && req.query.authorId !== 'ALL' ? req.query.authorId : undefined,
    search: typeof req.query.search === 'string' ? req.query.search : undefined,
  };
}

// ============================================================================
// 4. QUESTION BANK, EXAM PAPERS, MARKING & CERTIFICATES (/api/exam-admin)
// ============================================================================
export const examAdminRoutes = Router();
examAdminRoutes.use(requireAuth);

examAdminRoutes.get('/dashboard', requireExamBankAccess, (_req, res) => {
  try {
    res.json({ success: true, data: certificationService.getExamAdminDashboard() });
  } catch (err) {
    handleError(res, err);
  }
});

examAdminRoutes.get('/question-bank', requireExamBankAccess, (req, res) => {
  try {
    res.json({ success: true, data: certificationService.listQuestions(buildQuestionFilters(req)) });
  } catch (err) {
    handleError(res, err);
  }
});

examAdminRoutes.get('/questions', requireExamBankAccess, (req, res) => {
  try {
    res.json({ success: true, data: certificationService.listQuestions(buildQuestionFilters(req)) });
  } catch (err) {
    handleError(res, err);
  }
});

examAdminRoutes.get('/questions/export', requireExamBankAccess, (req, res) => {
  try {
    const exported = certificationService.exportQuestionsCsv(buildQuestionFilters(req));
    res.json({ success: true, data: exported });
  } catch (err) {
    handleError(res, err);
  }
});

examAdminRoutes.post(
  '/questions/import',
  requireExamBankAccess,
  requirePermission(STAFF_PERMISSIONS.EXAMINATIONS_MANAGE, STAFF_PERMISSIONS.RESULTS_MANAGE),
  (req, res) => {
    try {
      const data = certificationService.importQuestionsBatch(req.body || {}, getStaffActor(req));
      res.status(201).json({ success: true, data });
    } catch (err) {
      handleError(res, err);
    }
  }
);

examAdminRoutes.post(
  '/questions/ai-draft',
  requireExamBankAccess,
  requirePermission(STAFF_PERMISSIONS.EXAMINATIONS_MANAGE, STAFF_PERMISSIONS.RESULTS_MANAGE),
  async (req, res) => {
    try {
      const data = await certificationService.generateAiDraftQuestions(
        req.body || {},
        getStaffActor(req)
      );
      res.status(201).json({ success: true, data });
    } catch (err) {
      handleError(res, err);
    }
  }
);

examAdminRoutes.get('/questions/:questionId', requireExamBankAccess, (req, res) => {
  try {
    const data = certificationService.getQuestionById(String(req.params.questionId));
    res.json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

examAdminRoutes.get('/questions/:questionId/versions', requireExamBankAccess, (req, res) => {
  try {
    const data = certificationService.getQuestionVersions(String(req.params.questionId));
    res.json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

examAdminRoutes.post(
  '/questions',
  requireExamBankAccess,
  requirePermission(STAFF_PERMISSIONS.EXAMINATIONS_MANAGE, STAFF_PERMISSIONS.RESULTS_MANAGE),
  (req, res) => {
    try {
      const data = certificationService.createQuestion(req.body || {}, getStaffActor(req));
      res.status(201).json({ success: true, data });
    } catch (err) {
      handleError(res, err);
    }
  }
);

examAdminRoutes.patch(
  '/questions/:questionId',
  requireExamBankAccess,
  requirePermission(STAFF_PERMISSIONS.EXAMINATIONS_MANAGE, STAFF_PERMISSIONS.RESULTS_MANAGE),
  (req, res) => {
    try {
      const data = certificationService.editQuestion(
        String(req.params.questionId),
        req.body || {},
        getStaffActor(req)
      );
      res.json({ success: true, data });
    } catch (err) {
      handleError(res, err);
    }
  }
);

examAdminRoutes.post(
  '/questions/:questionId/review',
  requireExamBankAccess,
  requirePermission(
    STAFF_PERMISSIONS.EXAMINATIONS_MANAGE,
    STAFF_PERMISSIONS.RESULTS_APPROVE,
    STAFF_PERMISSIONS.RESULTS_MANAGE
  ),
  (req, res) => {
    try {
      const status = String(req.body?.status || 'UNDER_REVIEW').toUpperCase();
      if (!['DRAFT', 'UNDER_REVIEW', 'APPROVED', 'ARCHIVED'].includes(status)) {
        throw new CertificationHttpError(400, 'Invalid question status transition.');
      }
      const actor = getStaffActor(req);
      if (
        status === 'APPROVED' &&
        !req.staffUser?.permissions.includes(STAFF_PERMISSIONS.EXAMINATIONS_MANAGE) &&
        !req.staffUser?.permissions.includes(STAFF_PERMISSIONS.RESULTS_APPROVE)
      ) {
        throw new CertificationHttpError(403, 'Approval permission required to approve questions.');
      }
      const data = certificationService.reviewQuestion(
        String(req.params.questionId),
        status as 'DRAFT' | 'UNDER_REVIEW' | 'APPROVED' | 'ARCHIVED',
        actor,
        typeof req.body?.comment === 'string' ? req.body.comment : undefined
      );
      res.json({ success: true, data });
    } catch (err) {
      handleError(res, err);
    }
  }
);

examAdminRoutes.post(
  '/questions/:questionId/approve',
  requireExamBankAccess,
  requirePermission(STAFF_PERMISSIONS.EXAMINATIONS_MANAGE, STAFF_PERMISSIONS.RESULTS_APPROVE),
  (req, res) => {
    try {
      const data = certificationService.reviewQuestion(
        String(req.params.questionId),
        'APPROVED',
        getStaffActor(req),
        typeof req.body?.comment === 'string' ? req.body.comment : undefined
      );
      res.json({ success: true, data });
    } catch (err) {
      handleError(res, err);
    }
  }
);

examAdminRoutes.get('/categories', requireExamBankAccess, (req, res) => {
  try {
    const data = certificationService.listCategoriesAndTopics({
      examBody: typeof req.query.examBody === 'string' ? req.query.examBody : undefined,
      departmentId: typeof req.query.departmentId === 'string' ? req.query.departmentId : undefined,
      programmeId: typeof req.query.programmeId === 'string' ? req.query.programmeId : undefined,
    });
    res.json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

examAdminRoutes.post(
  '/categories',
  requireExamBankAccess,
  requirePermission(STAFF_PERMISSIONS.EXAMINATIONS_MANAGE, STAFF_PERMISSIONS.RESULTS_MANAGE),
  (req, res) => {
    try {
      const data = certificationService.createTopic(req.body || {}, getStaffActor(req));
      res.status(201).json({ success: true, data });
    } catch (err) {
      handleError(res, err);
    }
  }
);

examAdminRoutes.get('/topics', requireExamBankAccess, (req, res) => {
  try {
    const data = certificationService.listCategoriesAndTopics({
      examBody: typeof req.query.examBody === 'string' ? req.query.examBody : undefined,
      departmentId: typeof req.query.departmentId === 'string' ? req.query.departmentId : undefined,
      programmeId: typeof req.query.programmeId === 'string' ? req.query.programmeId : undefined,
    });
    res.json({ success: true, data: data.topics });
  } catch (err) {
    handleError(res, err);
  }
});

examAdminRoutes.post(
  '/topics',
  requireExamBankAccess,
  requirePermission(STAFF_PERMISSIONS.EXAMINATIONS_MANAGE, STAFF_PERMISSIONS.RESULTS_MANAGE),
  (req, res) => {
    try {
      const data = certificationService.createTopic(req.body || {}, getStaffActor(req));
      res.status(201).json({ success: true, data });
    } catch (err) {
      handleError(res, err);
    }
  }
);

examAdminRoutes.get('/templates', requireExamBankAccess, (_req, res) => {
  try {
    res.json({ success: true, data: certificationService.listExamTemplates() });
  } catch (err) {
    handleError(res, err);
  }
});

examAdminRoutes.post(
  '/templates',
  requireExamBankAccess,
  requirePermission(STAFF_PERMISSIONS.EXAMINATIONS_MANAGE, STAFF_PERMISSIONS.RESULTS_APPROVE),
  (req, res) => {
    try {
      const data = certificationService.createExamTemplate(req.body || {}, getStaffActor(req));
      res.status(201).json({ success: true, data });
    } catch (err) {
      handleError(res, err);
    }
  }
);

examAdminRoutes.get('/papers', requireExamBankAccess, (_req, res) => {
  try {
    res.json({ success: true, data: certificationService.listExamPapers() });
  } catch (err) {
    handleError(res, err);
  }
});

examAdminRoutes.post(
  '/papers',
  requireExamBankAccess,
  requirePermission(STAFF_PERMISSIONS.EXAMINATIONS_MANAGE),
  (req, res) => {
    try {
      const data = certificationService.createExamPaper(req.body || {}, getStaffActor(req));
      res.status(201).json({ success: true, data });
    } catch (err) {
      handleError(res, err);
    }
  }
);

examAdminRoutes.post(
  '/papers/:paperId/questions',
  requireExamBankAccess,
  requirePermission(STAFF_PERMISSIONS.EXAMINATIONS_MANAGE),
  (req, res) => {
    try {
      const data = certificationService.updatePaperQuestions(
        String(req.params.paperId),
        req.body || {},
        getStaffActor(req)
      );
      res.json({ success: true, data });
    } catch (err) {
      handleError(res, err);
    }
  }
);

examAdminRoutes.get('/papers/:paperId/preview', requireExamBankAccess, (req, res) => {
  try {
    const includeAnswerKey = req.query.includeAnswerKey !== 'false';
    const seed = typeof req.query.seed === 'string' ? req.query.seed : undefined;
    const data = certificationService.previewExamPaper(String(req.params.paperId), {
      seed,
      includeAnswerKey,
    });
    res.json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

examAdminRoutes.post(
  '/papers/:paperId/submit-approval',
  requireExamBankAccess,
  requirePermission(STAFF_PERMISSIONS.EXAMINATIONS_MANAGE, STAFF_PERMISSIONS.RESULTS_MANAGE),
  (req, res) => {
    try {
      const data = certificationService.submitPaperForApproval(
        String(req.params.paperId),
        typeof req.body?.comment === 'string' ? req.body.comment : undefined,
        getStaffActor(req)
      );
      res.json({ success: true, data });
    } catch (err) {
      handleError(res, err);
    }
  }
);

examAdminRoutes.post(
  '/papers/:paperId/publish',
  requireExamBankAccess,
  requirePermission(STAFF_PERMISSIONS.EXAMINATIONS_MANAGE, STAFF_PERMISSIONS.RESULTS_APPROVE),
  (req, res) => {
    try {
      const target = req.body?.status === 'APPROVED' ? 'APPROVED' : 'PUBLISHED';
      const data = certificationService.publishExamPaper(
        String(req.params.paperId),
        target,
        getStaffActor(req)
      );
      res.json({ success: true, data });
    } catch (err) {
      handleError(res, err);
    }
  }
);

examAdminRoutes.post(
  '/ai/generate',
  requireExamBankAccess,
  requirePermission(STAFF_PERMISSIONS.EXAMINATIONS_MANAGE, STAFF_PERMISSIONS.RESULTS_MANAGE),
  async (req, res) => {
    try {
      const data = await certificationService.generateAiDraftQuestions(
        req.body || {},
        getStaffActor(req)
      );
      res.status(201).json({ success: true, data });
    } catch (err) {
      handleError(res, err);
    }
  }
);

examAdminRoutes.get('/reports', requireExamBankAccess, (_req, res) => {
  try {
    res.json({ success: true, data: certificationService.getExamAdminReports() });
  } catch (err) {
    handleError(res, err);
  }
});

examAdminRoutes.get('/marking', (_req, res) => {
  try {
    res.json({ success: true, data: certificationService.listMarkingSubmissions() });
  } catch (err) {
    handleError(res, err);
  }
});

examAdminRoutes.post(
  '/marking/:submissionId/ai-draft',
  requirePermission(STAFF_PERMISSIONS.RESULTS_MANAGE, STAFF_PERMISSIONS.EXAMINATIONS_MANAGE),
  (req, res) => {
    try {
      const data = certificationService.generateAiMarkingDraft(
        String(req.params.submissionId),
        getStaffActor(req)
      );
      res.json({ success: true, data });
    } catch (err) {
      handleError(res, err);
    }
  }
);

examAdminRoutes.post(
  '/marking/:submissionId/grade',
  requirePermission(STAFF_PERMISSIONS.RESULTS_MANAGE, STAFF_PERMISSIONS.EXAMINATIONS_MANAGE),
  (req, res) => {
    try {
      const data = certificationService.saveHumanMarking(
        String(req.params.submissionId),
        req.body || {},
        getStaffActor(req)
      );
      res.json({ success: true, data });
    } catch (err) {
      handleError(res, err);
    }
  }
);

examAdminRoutes.post(
  '/marking/:submissionId/approve-release',
  requirePermission(STAFF_PERMISSIONS.RESULTS_APPROVE, STAFF_PERMISSIONS.EXAMINATIONS_MANAGE),
  (req, res) => {
    try {
      if (req.staffUser?.role === 'ACADEMIC_DEAN') {
        res.status(403).json({
          success: false,
          error: 'Academic Dean may review analytics and advise interventions but cannot unilaterally release final examination results.',
        });
        return;
      }
      const data = certificationService.approveAndReleaseResult(
        String(req.params.submissionId),
        typeof req.body?.moderatorNote === 'string' ? req.body.moderatorNote : undefined,
        getStaffActor(req)
      );
      res.json({ success: true, data });
    } catch (err) {
      handleError(res, err);
    }
  }
);

examAdminRoutes.get('/certificates', (_req, res) => {
  try {
    res.json({ success: true, data: certificationService.listCertificates() });
  } catch (err) {
    handleError(res, err);
  }
});

examAdminRoutes.get(
  '/certificates/eligibility/:studentRegNo',
  requirePermission(
    STAFF_PERMISSIONS.CERTIFICATES_ISSUE,
    STAFF_PERMISSIONS.EXAMINATIONS_MANAGE,
    STAFF_PERMISSIONS.RESULTS_MANAGE,
    STAFF_PERMISSIONS.RESULTS_APPROVE
  ),
  (req, res) => {
    try {
      const programmeId =
        typeof req.query.programmeId === 'string' && req.query.programmeId.trim()
          ? req.query.programmeId.trim()
          : undefined;
      const data = certificationService.checkCertificationEligibility(
        String(req.params.studentRegNo),
        programmeId
      );
      res.json({ success: true, data });
    } catch (err) {
      handleError(res, err);
    }
  }
);

examAdminRoutes.post(
  '/certificates/issue',
  requirePermission(STAFF_PERMISSIONS.CERTIFICATES_ISSUE),
  (req, res) => {
    try {
      const data = certificationService.issueCertificate(req.body || {}, getStaffActor(req));
      res.status(201).json({ success: true, data });
    } catch (err) {
      handleError(res, err);
    }
  }
);

function getExamWorkspace(): ExamWorkspaceState {
  const store = getDb();
  if (!store.examWorkspaceState) {
    store.examWorkspaceState = {
      questions: [],
      assessments: [],
      attempts: [],
      seatingAllocations: [],
      incidents: [],
      supplementaryDecisions: [],
      auditLog: [],
    };
    saveDb(store);
  }
  return store.examWorkspaceState;
}

function appendExamWorkspaceAudit(
  ws: ExamWorkspaceState,
  actor: string,
  action: string,
  detail: string
) {
  ws.auditLog.unshift({
    id: `exaud-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    timestampIso: new Date().toISOString(),
    actor,
    action,
    detail,
  });
}

examAdminRoutes.get('/workspace', async (req, res) => {
  try {
    const ws = getExamWorkspace();
    const store = getDb();
    let enrolledStudents: Array<{ regNo: string; fullName: string; programmeName: string }> = [];
    if (isPostgresConfigured()) {
      try {
        const rows = await pgDb
          .select({
            regNo: studentProfiles.registrationNumber,
            fullName: studentProfiles.fullName,
            programmeName: studentProfiles.programmeName,
          })
          .from(studentProfiles);
        enrolledStudents = rows.map((r) => ({
          regNo: r.regNo,
          fullName: r.fullName,
          programmeName: r.programmeName || 'Programme',
        }));
      } catch {
        enrolledStudents = [];
      }
    } else {
      enrolledStudents = store.studentAccounts.map((s) => ({
        regNo: s.admissionNumber,
        fullName: s.fullName,
        programmeName: s.programme,
      }));
    }
    res.json({
      success: true,
      data: {
        ...ws,
        enrolledStudents,
        venues: (store.examTimetableState?.venues ?? []).map((v) => v.name),
      },
    });
  } catch (err) {
    handleError(res, err);
  }
});

examAdminRoutes.post('/workspace/questions', requireExamBankAccess, (req, res) => {
  try {
    const actor = getStaffActor(req);
    const store = getDb();
    const ws = getExamWorkspace();
    const rec = {
      ...(req.body || {}),
      id: `eq-${Date.now()}`,
      version: 1,
      status: 'DRAFT',
      authorId: actor.id,
      authorName: actor.name,
      createdAtIso: new Date().toISOString(),
    };
    ws.questions.unshift(rec);
    appendExamWorkspaceAudit(ws, actor.name, 'QUESTION_DRAFT_CREATED', `Created draft ${rec.code || rec.id}`);
    saveDb(store);
    res.status(201).json({ success: true, data: rec });
  } catch (err) {
    handleError(res, err);
  }
});

examAdminRoutes.post('/workspace/questions/:id/review', requireExamBankAccess, (req, res) => {
  try {
    const actor = getStaffActor(req);
    const store = getDb();
    const ws = getExamWorkspace();
    const q = ws.questions.find((item) => String(item.id) === String(req.params.id));
    if (!q) {
      res.status(404).json({ success: false, error: 'Question not found.' });
      return;
    }
    const targetStatus = String(req.body?.status || 'IN_REVIEW').toUpperCase();
    if (
      targetStatus === 'APPROVED' &&
      q.authorId === actor.id &&
      String(req.portalUser?.primaryRole ?? req.staffUser?.role ?? '').toUpperCase() !== 'SUPER_ADMIN'
    ) {
      res.status(403).json({
        success: false,
        error: 'Author cannot approve their own question (four-eyes governance).',
      });
      return;
    }
    q.status = targetStatus;
    if (targetStatus === 'APPROVED') {
      q.reviewerId = actor.id;
      q.reviewerName = actor.name;
      q.approvedAt = new Date().toISOString();
    }
    if (typeof req.body?.reviewNote === 'string') {
      q.reviewNote = req.body.reviewNote;
    }
    appendExamWorkspaceAudit(ws, actor.name, `QUESTION_${targetStatus}`, `Marked ${q.code || q.id} ${targetStatus}`);
    saveDb(store);
    res.json({ success: true, data: q });
  } catch (err) {
    handleError(res, err);
  }
});

examAdminRoutes.post('/workspace/questions/:id/branch', requireExamBankAccess, (req, res) => {
  try {
    const actor = getStaffActor(req);
    const store = getDb();
    const ws = getExamWorkspace();
    const q = ws.questions.find((item) => String(item.id) === String(req.params.id));
    if (!q) {
      res.status(404).json({ success: false, error: 'Question not found.' });
      return;
    }
    const nextVersion = Number(q.version || 1) + 1;
    const branched = {
      ...q,
      id: `eq-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      parentQuestionId: q.id,
      version: nextVersion,
      prompt: typeof req.body?.prompt === 'string' && req.body.prompt.trim()
        ? req.body.prompt.trim()
        : `${q.prompt} [Revised v${nextVersion}]`,
      marks: req.body?.marks !== undefined ? Number(req.body.marks) : Number(q.marks || 1),
      status: 'DRAFT',
      authorId: actor.id,
      authorName: actor.name,
      reviewerId: undefined,
      reviewerName: undefined,
      reviewNote: undefined,
      createdAt: new Date().toISOString(),
    };
    ws.questions.unshift(branched);
    appendExamWorkspaceAudit(ws, actor.name, 'QUESTION_BRANCHED', `Branched ${q.code || q.id} into v${nextVersion} DRAFT`);
    saveDb(store);
    res.status(201).json({ success: true, data: branched });
  } catch (err) {
    handleError(res, err);
  }
});

examAdminRoutes.post('/workspace/assessments', requireExamBankAccess, (req, res) => {
  try {
    const actor = getStaffActor(req);
    const store = getDb();
    const ws = getExamWorkspace();
    const body = req.body || {};
    const fixedQuestionIds: string[] = Array.isArray(body.fixedQuestionIds) ? body.fixedQuestionIds : [];
    const randomPools = Array.isArray(body.randomPools) ? body.randomPools : [];
    const fixedMarks = ws.questions
      .filter((q) => fixedQuestionIds.includes(String(q.id)))
      .reduce((sum, q) => sum + Number(q.marks || 0), 0);
    const poolMarks = randomPools.reduce(
      (sum: number, p: any) => sum + Number(p.count || 0) * Number(p.marksPerQuestion || 5),
      0
    );
    const rec = {
      ...body,
      id: `asm-${Date.now()}`,
      fixedQuestionIds,
      randomPools,
      totalMarks: Number(body.totalMarks || fixedMarks + poolMarks),
      status: 'DRAFT',
      authorId: actor.id,
      authorName: actor.name,
      createdAtIso: new Date().toISOString(),
    };
    ws.assessments.unshift(rec);
    appendExamWorkspaceAudit(ws, actor.name, 'ASSESSMENT_CREATED', `Created ${rec.code || rec.title}`);
    saveDb(store);
    res.status(201).json({ success: true, data: rec });
  } catch (err) {
    handleError(res, err);
  }
});

examAdminRoutes.post('/workspace/assessments/:id/publish', requireExamBankAccess, (req, res) => {
  try {
    const actor = getStaffActor(req);
    const store = getDb();
    const ws = getExamWorkspace();
    const asm = ws.assessments.find((a) => String(a.id) === String(req.params.id));
    if (!asm) {
      res.status(404).json({ success: false, error: 'Assessment not found.' });
      return;
    }
    if (
      asm.authorId === actor.id &&
      String(req.portalUser?.primaryRole ?? req.staffUser?.role ?? '').toUpperCase() !== 'SUPER_ADMIN'
    ) {
      res.status(403).json({ success: false, error: 'Independent publisher required: author cannot publish their own assessment.' });
      return;
    }
    asm.status = 'PUBLISHED';
    asm.publisherId = actor.id;
    asm.publisherName = actor.name;
    asm.publishedAt = new Date().toISOString();
    appendExamWorkspaceAudit(ws, actor.name, 'ASSESSMENT_PUBLISHED', `Published ${asm.code || asm.title}`);
    saveDb(store);
    res.json({ success: true, data: asm });
  } catch (err) {
    handleError(res, err);
  }
});

function isAutoMarkableKind(kind: string): boolean {
  return [
    'MCQ_SINGLE',
    'MCQ_MULTI',
    'TRUE_FALSE_UNCERTAIN',
    'FILL_BLANK_EXACT',
    'FILL_BLANK_FUZZY',
    'DROPDOWN_CLOZE',
    'MATCHING',
    'ORDERING',
    'NUMERIC_TOLERANCE',
    'FORMULA_SAFE',
    'HOTSPOT_GRID',
  ].includes(kind);
}

examAdminRoutes.post('/workspace/attempts/start', (req, res) => {
  try {
    const actor = getStaffActor(req);
    const store = getDb();
    const ws = getExamWorkspace();
    const asm = ws.assessments.find((a) => String(a.id) === String(req.body?.assessmentId));
    if (!asm) {
      res.status(404).json({ success: false, error: 'Assessment not found.' });
      return;
    }
    const fixedIds = Array.isArray(asm.fixedQuestionIds)
      ? asm.fixedQuestionIds.map(String)
      : Array.isArray(asm.questionIds)
      ? asm.questionIds.map(String)
      : [];
    const selectedQuestions = ws.questions.filter((q) => fixedIds.includes(String(q.id)));
    const extraTimePct = Number(req.body?.extraTimePercent || 0);
    const baseMs = Number(asm.durationMinutes || 30) * 60000;
    const effectiveDeadlineIso = new Date(Date.now() + Math.round(baseMs * (1 + extraTimePct / 100))).toISOString();
    const frozenQuestions = selectedQuestions.map((q) => ({
      snapshotId: `snap-${q.id}-${Date.now()}`,
      questionId: String(q.id),
      code: String(q.code || q.id),
      version: Number(q.version || 1),
      kind: String(q.kind || 'MCQ_SINGLE'),
      catalogueTypeId: Number(q.catalogueTypeId || 1),
      autoMarkable: isAutoMarkableKind(String(q.kind || '')),
      marks: Number(q.marks || 1),
      prompt: String(q.prompt || ''),
      options: Array.isArray(q.options) ? q.options : undefined,
      rubricCriteria: Array.isArray(q.rubricCriteria) ? q.rubricCriteria : undefined,
    }));
    const maxPossibleMarks = frozenQuestions.reduce((s, fq) => s + fq.marks, 0);
    const hasUnmarkedItems = frozenQuestions.some((fq) => !fq.autoMarkable);
    const attempt = {
      id: `att-${Date.now()}`,
      anonymousScriptId: `ANON-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
      assessmentId: asm.id,
      assessmentTitle: asm.title,
      unitCode: asm.unitCode || '',
      studentRegNo: String(req.body?.studentRegNo || actor.id),
      studentName: String(req.body?.studentName || actor.name),
      extraTimePercent: extraTimePct,
      startedAtIso: new Date().toISOString(),
      effectiveDeadlineIso,
      ignoredLateSaveCount: 0,
      frozenQuestions,
      responses: {},
      questionMarks: frozenQuestions.map((fq) => ({
        questionId: fq.questionId,
        code: fq.code,
        maxMarks: fq.marks,
        awardedMarks: null,
        autoMarked: fq.autoMarkable,
      })),
      totalAwarded: 0,
      maxPossibleMarks,
      hasUnmarkedItems,
      passFailOutcome: null,
      moderationStatus: hasUnmarkedItems ? 'AUTO_PENDING_HUMAN' : 'MARKED_AWAITING_MODERATOR',
    };
    ws.attempts.unshift(attempt);
    appendExamWorkspaceAudit(ws, actor.name, 'CBT_ATTEMPT_STARTED', `Started ${attempt.anonymousScriptId}`);
    saveDb(store);
    res.status(201).json({ success: true, data: attempt });
  } catch (err) {
    handleError(res, err);
  }
});

examAdminRoutes.post('/workspace/attempts/:id/answer', (req, res) => {
  try {
    const store = getDb();
    const ws = getExamWorkspace();
    const att = ws.attempts.find((a) => String(a.id) === String(req.params.id));
    if (!att) {
      res.status(404).json({ success: false, error: 'Attempt not found.' });
      return;
    }
    const simulateOffset = Number(req.body?.simulateClockOffsetMs || 0);
    const nowMs = Date.now() + simulateOffset;
    const deadlineMs = new Date(String(att.effectiveDeadlineIso || '')).getTime();
    if (Number.isFinite(deadlineMs) && nowMs > deadlineMs + 30_000) {
      att.ignoredLateSaveCount = Number(att.ignoredLateSaveCount || 0) + 1;
      saveDb(store);
      res.status(400).json({ success: false, error: 'Answer rejected: past deadline + 30s grace window.' });
      return;
    }
    const responses = (att.responses ?? {}) as Record<string, unknown>;
    responses[String(req.body?.questionId)] = req.body?.value;
    att.responses = responses;
    att.lastAutosavedAtIso = new Date().toISOString();
    saveDb(store);
    res.json({ success: true, data: { savedAtIso: att.lastAutosavedAtIso } });
  } catch (err) {
    handleError(res, err);
  }
});

examAdminRoutes.post('/workspace/attempts/:id/submit', (req, res) => {
  try {
    const actor = getStaffActor(req);
    const store = getDb();
    const ws = getExamWorkspace();
    const att = ws.attempts.find((a) => String(a.id) === String(req.params.id));
    if (!att) {
      res.status(404).json({ success: false, error: 'Attempt not found.' });
      return;
    }
    const responses = (att.responses ?? {}) as Record<string, unknown>;
    const frozen = Array.isArray(att.frozenQuestions) ? att.frozenQuestions : [];
    const qMarks = frozen.map((fq: any) => {
      const qDef = ws.questions.find((q) => String(q.id) === String(fq.questionId));
      const resp = responses[String(fq.questionId)];
      let awarded: number | null = null;
      if (fq.autoMarkable && qDef) {
        if (fq.kind === 'MCQ_SINGLE' || fq.kind === 'TRUE_FALSE_UNCERTAIN') {
          const correct = Array.isArray(qDef.correctOptions) ? qDef.correctOptions[0] : undefined;
          awarded = resp && correct && String(resp) === String(correct) ? Number(fq.marks || 0) : 0;
        } else if (fq.kind === 'MCQ_MULTI' && Array.isArray(qDef.correctOptions)) {
          const chosen = Array.isArray(resp) ? resp.map(String) : [];
          const expected = qDef.correctOptions.map(String);
          const hits = chosen.filter((c: string) => expected.includes(c)).length;
          awarded = expected.length > 0 ? Math.round((hits / expected.length) * Number(fq.marks || 0) * 10) / 10 : 0;
        } else if (qDef.correctText !== undefined) {
          awarded =
            String(resp ?? '').trim().toLowerCase() === String(qDef.correctText).trim().toLowerCase()
              ? Number(fq.marks || 0)
              : 0;
        } else if (qDef.numericTarget !== undefined) {
          const val = Number(resp);
          const tol = Number(qDef.numericTolerance ?? 2) / 100;
          const target = Number(qDef.numericTarget);
          awarded = Number.isFinite(val) && Math.abs(val - target) <= Math.max(0.01, Math.abs(target) * tol)
            ? Number(fq.marks || 0)
            : 0;
        } else {
          awarded = 0;
        }
      }
      return {
        questionId: fq.questionId,
        code: fq.code,
        maxMarks: Number(fq.marks || 0),
        awardedMarks: awarded,
        autoMarked: Boolean(fq.autoMarkable),
      };
    });
    att.questionMarks = qMarks;
    att.totalAwarded = qMarks.reduce((s: number, m: any) => s + (typeof m.awardedMarks === 'number' ? m.awardedMarks : 0), 0);
    att.hasUnmarkedItems = qMarks.some((m: any) => m.awardedMarks === null);
    att.submittedAtIso = new Date().toISOString();
    att.moderationStatus = att.hasUnmarkedItems ? 'AUTO_PENDING_HUMAN' : 'MARKED_AWAITING_MODERATOR';
    appendExamWorkspaceAudit(ws, actor.name, 'CBT_ATTEMPT_SUBMITTED', `Submitted ${att.anonymousScriptId}`);
    saveDb(store);
    res.json({ success: true, data: att });
  } catch (err) {
    handleError(res, err);
  }
});

examAdminRoutes.post('/workspace/attempts/:id/score', requireExamBankAccess, (req, res) => {
  try {
    const actor = getStaffActor(req);
    const store = getDb();
    const ws = getExamWorkspace();
    const att = ws.attempts.find((a) => String(a.id) === String(req.params.id));
    if (!att) {
      res.status(404).json({ success: false, error: 'Attempt not found.' });
      return;
    }
    const questionId = String(req.body?.questionId || '');
    const rubricScores = (req.body?.rubricScores ?? {}) as Record<string, number>;
    const markerNote = typeof req.body?.markerNote === 'string' ? req.body.markerNote : '';
    const qMarks = Array.isArray(att.questionMarks) ? att.questionMarks : [];
    const target = qMarks.find((m: any) => String(m.questionId) === questionId);
    if (!target) {
      res.status(404).json({ success: false, error: 'Question mark entry not found.' });
      return;
    }
    const sum = Object.values(rubricScores).reduce((s, n) => s + Number(n || 0), 0);
    target.rubricScores = rubricScores;
    target.markerNote = markerNote;
    target.awardedMarks = Math.min(Number(target.maxMarks || 0), Math.max(0, sum));
    att.totalAwarded = qMarks.reduce((s: number, m: any) => s + (typeof m.awardedMarks === 'number' ? m.awardedMarks : 0), 0);
    att.hasUnmarkedItems = qMarks.some((m: any) => m.awardedMarks === null);
    if (!att.hasUnmarkedItems && att.moderationStatus === 'AUTO_PENDING_HUMAN') {
      att.moderationStatus = 'MARKED_AWAITING_MODERATOR';
    }
    appendExamWorkspaceAudit(ws, actor.name, 'RUBRIC_SCORED', `Scored ${target.code} on ${att.anonymousScriptId}`);
    saveDb(store);
    res.json({ success: true, data: att });
  } catch (err) {
    handleError(res, err);
  }
});

examAdminRoutes.post('/workspace/attempts/:id/release', requireExamBankAccess, (req, res) => {
  try {
    const actor = getStaffActor(req);
    const store = getDb();
    const ws = getExamWorkspace();
    const att = ws.attempts.find((a) => String(a.id) === String(req.params.id));
    if (!att) {
      res.status(404).json({ success: false, error: 'Attempt not found.' });
      return;
    }
    if (att.hasUnmarkedItems) {
      res.status(400).json({ success: false, error: 'Complete all unmarked rubric items before controlled release.' });
      return;
    }
    const asm = ws.assessments.find((a) => String(a.id) === String(att.assessmentId));
    const passThreshold = Number(asm?.passMarkPercent ?? 50);
    const maxMarks = Math.max(1, Number(att.maxPossibleMarks || 1));
    const pct = (Number(att.totalAwarded || 0) / maxMarks) * 100;
    att.moderationStatus = 'RELEASED';
    att.passFailOutcome = pct >= passThreshold ? 'PASS' : 'FAIL';
    att.releasedBy = actor.name;
    att.releasedAtIso = new Date().toISOString();
    appendExamWorkspaceAudit(ws, actor.name, 'ATTEMPT_RELEASED', `Released moderated script ${att.anonymousScriptId}`);
    saveDb(store);
    res.json({ success: true, data: att });
  } catch (err) {
    handleError(res, err);
  }
});

examAdminRoutes.post('/workspace/seating', requireExamBankAccess, (req, res) => {
  try {
    const actor = getStaffActor(req);
    const store = getDb();
    const ws = getExamWorkspace();
    const body = req.body || {};
    const attPct = Number(body.attendancePercent ?? 0);
    const feePct = Number(body.feeClearedPercent ?? 0);
    const conflict = ws.seatingAllocations.find(
      (s) =>
        s.venue === body.venue &&
        s.seatNumber === body.seatNumber &&
        s.examDate === body.examDate &&
        s.timeWindow === body.timeWindow
    );
    if (conflict) {
      res.status(409).json({ success: false, error: `Seat ${body.seatNumber} in ${body.venue} is already occupied for ${body.examDate}.` });
      return;
    }
    const permitStatus =
      feePct < 100 ? 'BLOCKED_FEE' : attPct < 75 ? 'BLOCKED_ATTENDANCE' : 'CLEARED';
    const seat = {
      ...body,
      id: `seat-${Date.now()}`,
      examId: String(body.examId || `ex-${Date.now()}`),
      permitStatus,
      checkedIn: false,
      createdAtIso: new Date().toISOString(),
    };
    ws.seatingAllocations.unshift(seat);
    appendExamWorkspaceAudit(ws, actor.name, 'SEAT_ALLOCATED', `Allocated ${seat.seatNumber} to ${seat.studentRegNo}`);
    saveDb(store);
    res.status(201).json({ success: true, data: seat });
  } catch (err) {
    handleError(res, err);
  }
});

examAdminRoutes.post('/workspace/seating/:id/checkin', requireExamBankAccess, (req, res) => {
  try {
    const actor = getStaffActor(req);
    const store = getDb();
    const ws = getExamWorkspace();
    const seat = ws.seatingAllocations.find((s) => String(s.id) === String(req.params.id));
    if (!seat) {
      res.status(404).json({ success: false, error: 'Seat allocation not found.' });
      return;
    }
    if (seat.permitStatus !== 'CLEARED') {
      res.status(403).json({ success: false, error: `Cannot check in candidate with permit status ${seat.permitStatus}.` });
      return;
    }
    seat.checkedIn = !Boolean(seat.checkedIn);
    appendExamWorkspaceAudit(ws, actor.name, 'SEAT_CHECKIN', `${seat.checkedIn ? 'Checked in' : 'Undid check-in for'} ${seat.studentRegNo}`);
    saveDb(store);
    res.json({ success: true, data: seat });
  } catch (err) {
    handleError(res, err);
  }
});

examAdminRoutes.post('/workspace/incidents', requireExamBankAccess, (req, res) => {
  try {
    const actor = getStaffActor(req);
    const store = getDb();
    const ws = getExamWorkspace();
    const inc = {
      ...(req.body || {}),
      id: `einc-${Date.now()}`,
      recordedBy: actor.name,
      recordedAtIso: new Date().toISOString(),
      resolutionStatus: 'OPEN',
    };
    ws.incidents.unshift(inc);
    appendExamWorkspaceAudit(ws, actor.name, 'INCIDENT_LOGGED', `Logged ${inc.category} at ${inc.venue}`);
    saveDb(store);
    res.status(201).json({ success: true, data: inc });
  } catch (err) {
    handleError(res, err);
  }
});

examAdminRoutes.post('/workspace/incidents/:id/resolve', requireExamBankAccess, (req, res) => {
  try {
    const actor = getStaffActor(req);
    const store = getDb();
    const ws = getExamWorkspace();
    const inc = ws.incidents.find((i) => String(i.id) === String(req.params.id));
    if (!inc) {
      res.status(404).json({ success: false, error: 'Incident not found.' });
      return;
    }
    inc.resolutionStatus = 'RESOLVED';
    inc.resolvedBy = actor.name;
    inc.resolvedAtIso = new Date().toISOString();
    appendExamWorkspaceAudit(ws, actor.name, 'INCIDENT_RESOLVED', `Resolved incident ${inc.id}`);
    saveDb(store);
    res.json({ success: true, data: inc });
  } catch (err) {
    handleError(res, err);
  }
});

examAdminRoutes.post('/workspace/supplementary', requireExamBankAccess, (req, res) => {
  try {
    const actor = getStaffActor(req);
    const store = getDb();
    const ws = getExamWorkspace();
    const dec = {
      ...(req.body || {}),
      id: `sup-${Date.now()}`,
      proposedById: actor.id,
      proposedByName: actor.name,
      status: 'PENDING_BOARD',
      proposedAtIso: new Date().toISOString(),
    };
    ws.supplementaryDecisions.unshift(dec);
    appendExamWorkspaceAudit(ws, actor.name, 'SUPPLEMENTARY_PROPOSED', `${dec.decisionType} proposed for ${dec.studentRegNo}`);
    saveDb(store);
    res.status(201).json({ success: true, data: dec });
  } catch (err) {
    handleError(res, err);
  }
});

examAdminRoutes.post('/workspace/supplementary/:id/decide', requireExamBankAccess, (req, res) => {
  try {
    const actor = getStaffActor(req);
    const store = getDb();
    const ws = getExamWorkspace();
    const dec = ws.supplementaryDecisions.find((d) => String(d.id) === String(req.params.id));
    if (!dec) {
      res.status(404).json({ success: false, error: 'Board recommendation not found.' });
      return;
    }
    if (
      dec.proposedById === actor.id &&
      String(req.portalUser?.primaryRole ?? req.staffUser?.role ?? '').toUpperCase() !== 'SUPER_ADMIN'
    ) {
      res.status(403).json({ success: false, error: 'Independent Board member required: proposer cannot approve own recommendation.' });
      return;
    }
    const status = String(req.body?.status || 'APPROVED').toUpperCase();
    dec.status = status === 'REJECTED' ? 'REJECTED' : 'APPROVED';
    dec.approvedById = actor.id;
    dec.approvedByName = actor.name;
    dec.decidedAtIso = new Date().toISOString();
    appendExamWorkspaceAudit(ws, actor.name, `SUPPLEMENTARY_${dec.status}`, `${dec.status} ${dec.decisionType} for ${dec.studentRegNo}`);
    saveDb(store);
    res.json({ success: true, data: dec });
  } catch (err) {
    handleError(res, err);
  }
});

// ============================================================================
// 5. INVIGILATOR PORTAL OPERATIONS (/api/invigilator)
// ============================================================================
export const invigilatorRoutes = Router();
invigilatorRoutes.use(requireAuth);
invigilatorRoutes.use(
  requirePermission(STAFF_PERMISSIONS.INVIGILATE_SESSIONS, STAFF_PERMISSIONS.EXAMINATIONS_MANAGE)
);

invigilatorRoutes.get('/dashboard', (_req, res) => {
  try {
    res.json({ success: true, data: certificationService.getInvigilatorDashboard() });
  } catch (err) {
    handleError(res, err);
  }
});

invigilatorRoutes.get('/sessions/:sessionId', (req, res) => {
  try {
    res.json({
      success: true,
      data: certificationService.getInvigilatorSessionDetail(String(req.params.sessionId)),
    });
  } catch (err) {
    handleError(res, err);
  }
});

invigilatorRoutes.post('/sessions/:sessionId/checkin', (req, res) => {
  try {
    const data = certificationService.verifyCandidateCheckIn(
      String(req.params.sessionId),
      req.body || {},
      getStaffActor(req)
    );
    res.json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

invigilatorRoutes.post('/sessions/:sessionId/control', (req, res) => {
  try {
    const action = String(req.body?.action || '').toUpperCase();
    if (!['START', 'PAUSE', 'RESUME', 'CANCEL', 'INVESTIGATE'].includes(action)) {
      throw new CertificationHttpError(400, 'Invalid invigilator session control action.');
    }
    const data = certificationService.controlInvigilatorSession(
      String(req.params.sessionId),
      action as 'START' | 'PAUSE' | 'RESUME' | 'CANCEL' | 'INVESTIGATE',
      typeof req.body?.reason === 'string' ? req.body.reason : undefined,
      getStaffActor(req)
    );
    res.json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

invigilatorRoutes.post('/sessions/:sessionId/closure-report', (req, res) => {
  try {
    const data = certificationService.submitSessionClosureReport(
      String(req.params.sessionId),
      req.body || {},
      getStaffActor(req)
    );
    res.json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

// ============================================================================
// 6. CANDIDATE PORTAL ROUTES (/api/candidate) — OWNERSHIP ENFORCED
// ============================================================================
export const candidateCertificationRoutes = Router();
candidateCertificationRoutes.use(requirePortalAuth);

candidateCertificationRoutes.get('/dashboard', (req, res) => {
  try {
    const student = resolveCandidateIdentity(req);
    res.json({
      success: true,
      data: certificationService.getCandidateDashboard(
        student.studentRegNo,
        student.studentName
      ),
    });
  } catch (err) {
    handleError(res, err);
  }
});

candidateCertificationRoutes.get('/modules', (req, res) => {
  try {
    const student = resolveCandidateIdentity(req);
    const dashboard = certificationService.getCandidateDashboard(
      student.studentRegNo,
      student.studentName
    );
    res.json({ success: true, data: dashboard.assignedModules });
  } catch (err) {
    handleError(res, err);
  }
});

candidateCertificationRoutes.get('/credits', (req, res) => {
  try {
    const student = resolveCandidateIdentity(req);
    const dashboard = certificationService.getCandidateDashboard(
      student.studentRegNo,
      student.studentName
    );
    res.json({
      success: true,
      data: {
        wallet: dashboard.wallet,
        lowCreditAlert: dashboard.lowCreditAlert,
        transactions: dashboard.transactions,
      },
    });
  } catch (err) {
    handleError(res, err);
  }
});

candidateCertificationRoutes.get('/examinations', (req, res) => {
  try {
    const student = resolveCandidateIdentity(req);
    const dashboard = certificationService.getCandidateDashboard(
      student.studentRegNo,
      student.studentName
    );
    res.json({ success: true, data: dashboard.upcomingExams });
  } catch (err) {
    handleError(res, err);
  }
});

candidateCertificationRoutes.post('/examinations/:examOrSessionId/launch', (req, res) => {
  try {
    const student = resolveCandidateIdentity(req);
    const idempotencyKey =
      typeof req.body?.idempotencyKey === 'string' ? req.body.idempotencyKey : undefined;
    const data = certificationService.launchCandidateExam(
      String(req.params.examOrSessionId),
      student,
      idempotencyKey
    );
    res.json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});

candidateCertificationRoutes.get('/results', (req, res) => {
  try {
    const student = resolveCandidateIdentity(req);
    res.json({
      success: true,
      data: certificationService.listMarkingSubmissions(student.studentRegNo),
    });
  } catch (err) {
    handleError(res, err);
  }
});

candidateCertificationRoutes.get('/certificates', (req, res) => {
  try {
    const student = resolveCandidateIdentity(req);
    res.json({
      success: true,
      data: certificationService.listCertificates(student.studentRegNo),
    });
  } catch (err) {
    handleError(res, err);
  }
});

// ============================================================================
// 7. PUBLIC DIGITAL CERTIFICATE VERIFICATION (/api/public/verify-certificate)
// ============================================================================
export const publicCertVerifyRoutes = Router();

publicCertVerifyRoutes.get('/:serialOrCode', (req, res) => {
  try {
    const data = certificationService.verifyCertificatePublic(
      decodeURIComponent(String(req.params.serialOrCode || ''))
    );
    res.json({ success: true, data });
  } catch (err) {
    handleError(res, err);
  }
});
