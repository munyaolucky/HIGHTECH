import { Router, type Request, type Response } from 'express';
import { requireAuth, requirePermission, requirePortalAuth } from '../../middleware/auth.ts';
import { STAFF_PERMISSIONS } from '../staff/staff.permissions.ts';
import { CertificationHttpError, type CertificationActor } from './certification.service.ts';
import { multiBodyCertificationService } from './multiBodyCertification.service.ts';

function handleErr(res: Response, err: unknown): void {
  if (err instanceof CertificationHttpError) {
    res.status(err.statusCode).json({ success: false, error: err.message });
    return;
  }
  const message = err instanceof Error ? err.message : 'Unexpected certification framework error.';
  res.status(500).json({ success: false, error: message });
}

function getStaffActor(req: Request): CertificationActor & { actorRegNo?: string | null } {
  if (!req.staffUser) {
    throw new CertificationHttpError(401, 'Authenticated staff session required.');
  }
  return {
    id: req.staffUser.id,
    name: req.staffUser.fullName,
    role: req.staffUser.role,
    actorRegNo: req.portalUser?.registrationNumber ?? null,
  };
}

function resolvePortalCandidate(req: Request): {
  id: string;
  regNo: string;
  fullName: string;
  role: string;
  isStudent: boolean;
} {
  if (req.portalUser) {
    const isStudent = req.portalUser.primaryRole.toUpperCase() === 'STUDENT';
    const regNo = (req.portalUser.registrationNumber || req.portalUser.uid).toUpperCase();
    return {
      id: req.portalUser.uid,
      regNo,
      fullName: req.portalUser.fullName,
      role: req.portalUser.primaryRole,
      isStudent,
    };
  }
  if (req.staffUser) {
    const requested = typeof req.query.studentRegNo === 'string' && req.query.studentRegNo.trim()
      ? req.query.studentRegNo.trim().toUpperCase()
      : 'HCA/STU/2026/001';
    return {
      id: req.staffUser.id,
      regNo: requested,
      fullName: requested === 'HCA/STU/2026/001' ? 'Amina Wanjiku' : requested,
      role: req.staffUser.role,
      isStudent: false,
    };
  }
  throw new CertificationHttpError(401, 'Portal authentication required.');
}

// ============================================================================
// 1. AWARDING BODIES (/api/awarding-bodies)
// ============================================================================
export const awardingBodiesRoutes = Router();
awardingBodiesRoutes.use(requirePortalAuth);

awardingBodiesRoutes.get('/', (req, res) => {
  try {
    const data = multiBodyCertificationService.listAwardingBodies({
      category: typeof req.query.category === 'string' ? req.query.category : undefined,
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
    });
    res.json({ success: true, data });
  } catch (err) {
    handleErr(res, err);
  }
});

awardingBodiesRoutes.get('/:id', (req, res) => {
  try {
    res.json({ success: true, data: multiBodyCertificationService.getAwardingBody(String(req.params.id)) });
  } catch (err) {
    handleErr(res, err);
  }
});

awardingBodiesRoutes.post(
  '/',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.CERTIFICATION_BODIES_MANAGE),
  (req, res) => {
    try {
      const created = multiBodyCertificationService.createAwardingBody(req.body || {}, getStaffActor(req));
      res.status(201).json({ success: true, data: created });
    } catch (err) {
      handleErr(res, err);
    }
  }
);

awardingBodiesRoutes.patch(
  '/:id',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.CERTIFICATION_BODIES_MANAGE),
  (req, res) => {
    try {
      const updated = multiBodyCertificationService.updateAwardingBody(
        String(req.params.id),
        req.body || {},
        getStaffActor(req)
      );
      res.json({ success: true, data: updated });
    } catch (err) {
      handleErr(res, err);
    }
  }
);

awardingBodiesRoutes.patch(
  '/:id/status',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.CERTIFICATION_BODIES_MANAGE),
  (req, res) => {
    try {
      const status = String(req.body?.status || '').toUpperCase();
      if (!['ACTIVE', 'SUSPENDED', 'ARCHIVED'].includes(status)) {
        throw new CertificationHttpError(400, 'Status must be ACTIVE, SUSPENDED, or ARCHIVED.');
      }
      const updated = multiBodyCertificationService.setAwardingBodyStatus(
        String(req.params.id),
        status as 'ACTIVE' | 'SUSPENDED' | 'ARCHIVED',
        getStaffActor(req)
      );
      res.json({ success: true, data: updated });
    } catch (err) {
      handleErr(res, err);
    }
  }
);

awardingBodiesRoutes.delete(
  '/:id',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.CERTIFICATION_BODIES_MANAGE),
  (req, res) => {
    try {
      res.json({
        success: true,
        data: multiBodyCertificationService.deleteAwardingBody(String(req.params.id), getStaffActor(req)),
      });
    } catch (err) {
      handleErr(res, err);
    }
  }
);

// ============================================================================
// 2. QUALIFICATIONS & REQUIREMENTS (/api/qualifications)
// ============================================================================
export const qualificationsRoutes = Router();
qualificationsRoutes.use(requirePortalAuth);

qualificationsRoutes.get('/', (req, res) => {
  try {
    const data = multiBodyCertificationService.listQualifications({
      awardingBodyId: typeof req.query.awardingBodyId === 'string' ? req.query.awardingBodyId : undefined,
      status: typeof req.query.status === 'string' ? req.query.status : undefined,
      search: typeof req.query.search === 'string' ? req.query.search : undefined,
    });
    res.json({ success: true, data });
  } catch (err) {
    handleErr(res, err);
  }
});

qualificationsRoutes.get('/:id', (req, res) => {
  try {
    res.json({ success: true, data: multiBodyCertificationService.getQualificationDetail(String(req.params.id)) });
  } catch (err) {
    handleErr(res, err);
  }
});

qualificationsRoutes.post(
  '/',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.CERTIFICATION_QUALIFICATIONS_MANAGE),
  (req, res) => {
    try {
      const created = multiBodyCertificationService.createQualification(req.body || {}, getStaffActor(req));
      res.status(201).json({ success: true, data: created });
    } catch (err) {
      handleErr(res, err);
    }
  }
);

qualificationsRoutes.patch(
  '/:id',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.CERTIFICATION_QUALIFICATIONS_MANAGE),
  (req, res) => {
    try {
      const updated = multiBodyCertificationService.updateQualification(
        String(req.params.id),
        req.body || {},
        getStaffActor(req)
      );
      res.json({ success: true, data: updated });
    } catch (err) {
      handleErr(res, err);
    }
  }
);

qualificationsRoutes.post(
  '/:id/publish',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.CERTIFICATION_QUALIFICATIONS_MANAGE),
  (req, res) => {
    try {
      const published = multiBodyCertificationService.publishQualification(
        String(req.params.id),
        getStaffActor(req)
      );
      res.json({ success: true, data: published });
    } catch (err) {
      handleErr(res, err);
    }
  }
);

qualificationsRoutes.post(
  '/:id/requirements',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.CERTIFICATION_REQUIREMENTS_MANAGE),
  (req, res) => {
    try {
      const created = multiBodyCertificationService.addQualificationRequirement(
        String(req.params.id),
        req.body || {},
        getStaffActor(req)
      );
      res.status(201).json({ success: true, data: created });
    } catch (err) {
      handleErr(res, err);
    }
  }
);

qualificationsRoutes.patch(
  '/:id/requirements/:reqId',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.CERTIFICATION_REQUIREMENTS_MANAGE),
  (req, res) => {
    try {
      const updated = multiBodyCertificationService.updateQualificationRequirement(
        String(req.params.id),
        String(req.params.reqId),
        req.body || {},
        getStaffActor(req)
      );
      res.json({ success: true, data: updated });
    } catch (err) {
      handleErr(res, err);
    }
  }
);

qualificationsRoutes.delete(
  '/:id/requirements/:reqId',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.CERTIFICATION_REQUIREMENTS_MANAGE),
  (req, res) => {
    try {
      res.json({
        success: true,
        data: multiBodyCertificationService.deleteQualificationRequirement(
          String(req.params.id),
          String(req.params.reqId),
          getStaffActor(req)
        ),
      });
    } catch (err) {
      handleErr(res, err);
    }
  }
);

// ============================================================================
// 3. STUDENT QUALIFICATIONS, EVIDENCE & ELIGIBILITY (/api/student-qualifications)
// ============================================================================
export const studentQualificationsRoutes = Router();
studentQualificationsRoutes.use(requirePortalAuth);

studentQualificationsRoutes.get('/me', (req, res) => {
  try {
    const candidate = resolvePortalCandidate(req);
    const items = multiBodyCertificationService.listStudentQualifications({
      studentRegNo: candidate.regNo,
    });
    res.json({ success: true, data: items });
  } catch (err) {
    handleErr(res, err);
  }
});

studentQualificationsRoutes.get('/passport/me', (req, res) => {
  try {
    const candidate = resolvePortalCandidate(req);
    res.json({
      success: true,
      data: multiBodyCertificationService.getStudentSkillsPassport(candidate.regNo, candidate.fullName),
    });
  } catch (err) {
    handleErr(res, err);
  }
});

studentQualificationsRoutes.get(
  '/',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.CERTIFICATION_ELIGIBILITY_VIEW, STAFF_PERMISSIONS.STUDENTS_VIEW),
  (req, res) => {
    try {
      const data = multiBodyCertificationService.listStudentQualifications({
        studentRegNo: typeof req.query.studentRegNo === 'string' ? req.query.studentRegNo : undefined,
        qualificationId: typeof req.query.qualificationId === 'string' ? req.query.qualificationId : undefined,
        status: typeof req.query.status === 'string' ? req.query.status : undefined,
      });
      res.json({ success: true, data });
    } catch (err) {
      handleErr(res, err);
    }
  }
);

studentQualificationsRoutes.post('/', (req, res) => {
  try {
    const candidate = resolvePortalCandidate(req);
    const requestedReg = String(req.body?.studentRegNo || candidate.regNo).trim().toUpperCase();
    if (candidate.isStudent && requestedReg !== candidate.regNo) {
      throw new CertificationHttpError(403, 'Students can only enroll themselves in qualifications.');
    }
    if (!candidate.isStudent && req.staffUser) {
      const perms = req.staffUser.permissions;
      if (
        !perms.includes(STAFF_PERMISSIONS.CERTIFICATION_QUALIFICATIONS_MANAGE) &&
        !perms.includes(STAFF_PERMISSIONS.REGISTRATION_MANAGE) &&
        !perms.includes(STAFF_PERMISSIONS.EXAMINATIONS_MANAGE)
      ) {
        throw new CertificationHttpError(403, 'Staff permission required to enroll students in qualifications.');
      }
    }
    const created = multiBodyCertificationService.enrollStudentQualification(
      {
        studentRegNo: requestedReg,
        studentName: req.body?.studentName || (requestedReg === candidate.regNo ? candidate.fullName : undefined),
        qualificationId: String(req.body?.qualificationId || ''),
        targetCompletionDate: req.body?.targetCompletionDate,
      },
      { id: candidate.id, name: candidate.fullName, role: candidate.role }
    );
    res.status(201).json({ success: true, data: created });
  } catch (err) {
    handleErr(res, err);
  }
});

studentQualificationsRoutes.get('/:id', (req, res) => {
  try {
    const candidate = resolvePortalCandidate(req);
    const detail = multiBodyCertificationService.getStudentQualificationDetail(String(req.params.id));
    if (candidate.isStudent && detail.studentRegNo.toUpperCase() !== candidate.regNo) {
      throw new CertificationHttpError(403, 'Access denied to another candidate qualification record.');
    }
    res.json({ success: true, data: detail });
  } catch (err) {
    handleErr(res, err);
  }
});

studentQualificationsRoutes.get('/:id/eligibility', (req, res) => {
  try {
    const candidate = resolvePortalCandidate(req);
    const detail = multiBodyCertificationService.getStudentQualificationDetail(String(req.params.id));
    if (candidate.isStudent && detail.studentRegNo.toUpperCase() !== candidate.regNo) {
      throw new CertificationHttpError(403, 'Access denied to another candidate eligibility evaluation.');
    }
    const result = multiBodyCertificationService.evaluateStudentQualificationEligibility(detail.id, {
      id: candidate.id,
      name: candidate.fullName,
      role: candidate.role,
    });
    res.json({ success: true, data: result });
  } catch (err) {
    handleErr(res, err);
  }
});

studentQualificationsRoutes.get('/:id/evidence', (req, res) => {
  try {
    const candidate = resolvePortalCandidate(req);
    const detail = multiBodyCertificationService.getStudentQualificationDetail(String(req.params.id));
    if (candidate.isStudent && detail.studentRegNo.toUpperCase() !== candidate.regNo) {
      throw new CertificationHttpError(403, 'Access denied to another candidate evidence.');
    }
    res.json({
      success: true,
      data: multiBodyCertificationService.listEvidenceForStudentQualification(detail.id),
    });
  } catch (err) {
    handleErr(res, err);
  }
});

studentQualificationsRoutes.post('/:id/evidence', (req, res) => {
  try {
    const candidate = resolvePortalCandidate(req);
    const evidence = multiBodyCertificationService.submitQualificationEvidence(
      String(req.params.id),
      req.body || {},
      {
        id: candidate.id,
        name: candidate.fullName,
        role: candidate.role,
        isStudentOwnerRegNo: candidate.isStudent ? candidate.regNo : undefined,
      }
    );
    res.status(201).json({ success: true, data: evidence });
  } catch (err) {
    handleErr(res, err);
  }
});

studentQualificationsRoutes.post(
  '/evidence/:id/review',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.CERTIFICATION_EVIDENCE_REVIEW),
  (req, res) => {
    try {
      const decision = String(req.body?.decision || '').toUpperCase();
      if (!['ACCEPTED', 'REJECTED', 'UNDER_REVIEW'].includes(decision)) {
        throw new CertificationHttpError(400, 'Decision must be ACCEPTED, REJECTED, or UNDER_REVIEW.');
      }
      const reviewed = multiBodyCertificationService.reviewQualificationEvidence(
        String(req.params.id),
        {
          decision: decision as 'ACCEPTED' | 'REJECTED' | 'UNDER_REVIEW',
          score: req.body?.score !== undefined ? Number(req.body.score) : undefined,
          reviewNotes: req.body?.reviewNotes,
        },
        getStaffActor(req)
      );
      res.json({ success: true, data: reviewed });
    } catch (err) {
      handleErr(res, err);
    }
  }
);

studentQualificationsRoutes.post(
  '/evidence/:id/waive',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.CERTIFICATION_EVIDENCE_REVIEW),
  (req, res) => {
    try {
      const waived = multiBodyCertificationService.waiveQualificationEvidence(
        String(req.params.id),
        { reason: String(req.body?.reason || '') },
        getStaffActor(req)
      );
      res.json({ success: true, data: waived });
    } catch (err) {
      handleErr(res, err);
    }
  }
);

studentQualificationsRoutes.post(
  '/:id/approve',
  requireAuth,
  requirePermission(
    STAFF_PERMISSIONS.CERTIFICATION_APPROVAL_MANAGE,
    STAFF_PERMISSIONS.CERTIFICATES_ISSUE
  ),
  (req, res) => {
    try {
      const result = multiBodyCertificationService.approveAndOptionallyIssueCertificate(
        String(req.params.id),
        { issueCertificate: req.body?.issueCertificate !== false },
        getStaffActor(req)
      );
      res.json({ success: true, data: result });
    } catch (err) {
      handleErr(res, err);
    }
  }
);

// ============================================================================
// 4. LEARNING PATHWAYS & DUOLINGO-STYLE ENGINE (/api/learning)
// ============================================================================
export const learningRoutes = Router();
learningRoutes.use(requirePortalAuth);

learningRoutes.get('/me', (req, res) => {
  try {
    const candidate = resolvePortalCandidate(req);
    res.json({
      success: true,
      data: multiBodyCertificationService.getStudentLearningHub(candidate.regNo, candidate.fullName),
    });
  } catch (err) {
    handleErr(res, err);
  }
});

learningRoutes.get('/me/progress', (req, res) => {
  try {
    const candidate = resolvePortalCandidate(req);
    const hub = multiBodyCertificationService.getStudentLearningHub(candidate.regNo, candidate.fullName);
    res.json({ success: true, data: { summary: hub.summary, enrollments: hub.enrollments, lessonProgress: hub.lessonProgress } });
  } catch (err) {
    handleErr(res, err);
  }
});

learningRoutes.get('/me/achievements', (req, res) => {
  try {
    const candidate = resolvePortalCandidate(req);
    const hub = multiBodyCertificationService.getStudentLearningHub(candidate.regNo, candidate.fullName);
    res.json({ success: true, data: { badges: hub.badges, summary: hub.summary, recentXpTransactions: hub.recentXpTransactions } });
  } catch (err) {
    handleErr(res, err);
  }
});

learningRoutes.get('/pathways', (req, res) => {
  try {
    const canSeeDrafts = Boolean(
      req.staffUser?.permissions.includes(STAFF_PERMISSIONS.CERTIFICATION_PATHWAYS_MANAGE)
    );
    const data = multiBodyCertificationService.listLearningPathways({
      includeDrafts: canSeeDrafts && req.query.includeDrafts === 'true',
      awardingBodyId: typeof req.query.awardingBodyId === 'string' ? req.query.awardingBodyId : undefined,
    });
    res.json({ success: true, data });
  } catch (err) {
    handleErr(res, err);
  }
});

learningRoutes.get('/pathways/:id', (req, res) => {
  try {
    const canManage = Boolean(
      req.staffUser?.permissions.includes(STAFF_PERMISSIONS.CERTIFICATION_PATHWAYS_MANAGE)
    );
    const includeAnswerKey = canManage && req.query.includeAnswerKey === 'true';
    const data = multiBodyCertificationService.getLearningPathwayDetail(String(req.params.id), {
      includeDrafts: canManage,
      includeAnswerKey,
    });
    res.json({ success: true, data });
  } catch (err) {
    handleErr(res, err);
  }
});

learningRoutes.post(
  '/pathways',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.CERTIFICATION_PATHWAYS_MANAGE),
  (req, res) => {
    try {
      const created = multiBodyCertificationService.createLearningPathway(req.body || {}, getStaffActor(req));
      res.status(201).json({ success: true, data: created });
    } catch (err) {
      handleErr(res, err);
    }
  }
);

learningRoutes.post(
  '/modules',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.CERTIFICATION_PATHWAYS_MANAGE),
  (req, res) => {
    try {
      const created = multiBodyCertificationService.createLearningModule(req.body || {}, getStaffActor(req));
      res.status(201).json({ success: true, data: created });
    } catch (err) {
      handleErr(res, err);
    }
  }
);

learningRoutes.post(
  '/lessons',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.CERTIFICATION_PATHWAYS_MANAGE),
  (req, res) => {
    try {
      const created = multiBodyCertificationService.createLearningLesson(req.body || {}, getStaffActor(req));
      res.status(201).json({ success: true, data: created });
    } catch (err) {
      handleErr(res, err);
    }
  }
);

learningRoutes.post(
  '/lessons/:id/publish',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.CERTIFICATION_PATHWAYS_MANAGE),
  (req, res) => {
    try {
      const isPublished = req.body?.isPublished !== false;
      const updated = multiBodyCertificationService.publishLearningLesson(
        String(req.params.id),
        isPublished,
        getStaffActor(req)
      );
      res.json({ success: true, data: updated });
    } catch (err) {
      handleErr(res, err);
    }
  }
);

learningRoutes.post('/enrollments', (req, res) => {
  try {
    const candidate = resolvePortalCandidate(req);
    const pathwayId = String(req.body?.pathwayId || '');
    const enrollment = multiBodyCertificationService.enrollInLearningPathway(
      pathwayId,
      candidate.regNo,
      candidate.fullName
    );
    res.status(201).json({ success: true, data: enrollment });
  } catch (err) {
    handleErr(res, err);
  }
});

learningRoutes.get('/lessons/:id', (req, res) => {
  try {
    const candidate = resolvePortalCandidate(req);
    res.json({
      success: true,
      data: multiBodyCertificationService.getStudentLessonDetail(String(req.params.id), candidate.regNo),
    });
  } catch (err) {
    handleErr(res, err);
  }
});

learningRoutes.post('/exercises/:id/attempts', (req, res) => {
  try {
    const candidate = resolvePortalCandidate(req);
    const result = multiBodyCertificationService.submitExerciseAttempt(
      String(req.params.id),
      candidate.regNo,
      candidate.fullName,
      {
        submittedAnswer: req.body?.submittedAnswer,
        idempotencyKey: req.body?.idempotencyKey,
      }
    );
    res.json({ success: true, data: result });
  } catch (err) {
    handleErr(res, err);
  }
});

learningRoutes.post('/lessons/:id/complete', (req, res) => {
  try {
    const candidate = resolvePortalCandidate(req);
    const result = multiBodyCertificationService.completeLearningLesson(
      String(req.params.id),
      candidate.regNo,
      candidate.fullName,
      { idempotencyKey: req.body?.idempotencyKey }
    );
    res.json({ success: true, data: result });
  } catch (err) {
    handleErr(res, err);
  }
});

// ============================================================================
// 5. UNIFIED CERTIFICATION FRAMEWORK ALIASES (/api/certification)
// ============================================================================
export const certificationFrameworkRoutes = Router();
certificationFrameworkRoutes.use(requirePortalAuth);

certificationFrameworkRoutes.get('/bodies', (req, res) => {
  try {
    res.json({
      success: true,
      data: multiBodyCertificationService.listAwardingBodies({
        category: typeof req.query.category === 'string' ? req.query.category : undefined,
        status: typeof req.query.status === 'string' ? req.query.status : undefined,
      }),
    });
  } catch (err) {
    handleErr(res, err);
  }
});

certificationFrameworkRoutes.post(
  '/bodies',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.CERTIFICATION_BODIES_MANAGE),
  (req, res) => {
    try {
      res.status(201).json({
        success: true,
        data: multiBodyCertificationService.createAwardingBody(req.body || {}, getStaffActor(req)),
      });
    } catch (err) {
      handleErr(res, err);
    }
  }
);

certificationFrameworkRoutes.get('/qualifications', (req, res) => {
  try {
    res.json({
      success: true,
      data: multiBodyCertificationService.listQualifications({
        awardingBodyId: typeof req.query.awardingBodyId === 'string' ? req.query.awardingBodyId : undefined,
      }),
    });
  } catch (err) {
    handleErr(res, err);
  }
});

certificationFrameworkRoutes.post(
  '/qualifications',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.CERTIFICATION_QUALIFICATIONS_MANAGE),
  (req, res) => {
    try {
      res.status(201).json({
        success: true,
        data: multiBodyCertificationService.createQualification(req.body || {}, getStaffActor(req)),
      });
    } catch (err) {
      handleErr(res, err);
    }
  }
);

certificationFrameworkRoutes.get('/pathways', (_req, res) => {
  try {
    res.json({
      success: true,
      data: multiBodyCertificationService.listLearningPathways({ includeDrafts: false }),
    });
  } catch (err) {
    handleErr(res, err);
  }
});

certificationFrameworkRoutes.get('/students/:studentId/eligibility/:qualificationId', (req, res) => {
  try {
    const candidate = resolvePortalCandidate(req);
    const studentReg = decodeURIComponent(String(req.params.studentId)).trim().toUpperCase();
    const qualId = String(req.params.qualificationId);
    if (candidate.isStudent && studentReg !== candidate.regNo) {
      throw new CertificationHttpError(403, 'Candidates can only view their own eligibility.');
    }
    const existing = multiBodyCertificationService.listStudentQualifications({
      studentRegNo: studentReg,
      qualificationId: qualId,
    })[0];
    if (!existing) {
      throw new CertificationHttpError(404, 'Student is not enrolled in the specified qualification.');
    }
    const evaluation = multiBodyCertificationService.evaluateStudentQualificationEligibility(existing.id, {
      id: candidate.id,
      name: candidate.fullName,
      role: candidate.role,
    });
    res.json({ success: true, data: evaluation });
  } catch (err) {
    handleErr(res, err);
  }
});
