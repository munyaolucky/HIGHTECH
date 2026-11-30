import { Router, type NextFunction, type Request, type Response } from 'express';
import { requireAuth } from '../../middleware/auth.ts';
import { STAFF_PERMISSIONS } from '../staff/staff.permissions.ts';
import { AIAssessmentError, aiAssessmentService } from './aiAssessment.service.ts';

export const aiAssessmentRoutes = Router();

aiAssessmentRoutes.use(requireAuth);

function requirePerm(permission: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.staffUser || !req.staffUser.permissions.includes(permission)) {
      res.status(403).json({
        success: false,
        error: `Access denied. Requires ${permission} permission.`,
      });
      return;
    }
    next();
  };
}

function handleAiError(res: Response, err: unknown) {
  if (err instanceof AIAssessmentError) {
    res.status(err.statusCode).json({ success: false, error: err.message });
    return;
  }
  res.status(500).json({
    success: false,
    error: err instanceof Error ? err.message : 'AI assessment operation failed.',
  });
}

aiAssessmentRoutes.get('/jobs', requirePerm(STAFF_PERMISSIONS.EXAM_AI_REVIEW), (_req, res) => {
  try {
    res.json({ success: true, data: aiAssessmentService.listJobsAndReviews() });
  } catch (err) {
    handleAiError(res, err);
  }
});

aiAssessmentRoutes.post(
  '/questions/generate',
  requirePerm(STAFF_PERMISSIONS.EXAM_AI_GENERATE),
  async (req, res) => {
    try {
      const result = await aiAssessmentService.generateQuestionDrafts(
        {
          id: req.staffUser!.id,
          fullName: req.staffUser!.fullName,
          role: req.staffUser!.role,
        },
        req.body || {}
      );
      res.status(201).json({ success: true, data: result });
    } catch (err) {
      handleAiError(res, err);
    }
  }
);

aiAssessmentRoutes.post(
  '/marking/suggest',
  requirePerm(STAFF_PERMISSIONS.EXAM_AI_GENERATE),
  async (req, res) => {
    try {
      const result = await aiAssessmentService.suggestExamMark(
        {
          id: req.staffUser!.id,
          fullName: req.staffUser!.fullName,
          role: req.staffUser!.role,
        },
        req.body || {}
      );
      res.json({ success: true, data: result });
    } catch (err) {
      handleAiError(res, err);
    }
  }
);

aiAssessmentRoutes.post(
  '/reviews/:reviewId/decision',
  requirePerm(STAFF_PERMISSIONS.EXAM_AI_REVIEW),
  (req, res) => {
    try {
      const updated = aiAssessmentService.decideAiReview(
        {
          id: req.staffUser!.id,
          fullName: req.staffUser!.fullName,
          role: req.staffUser!.role,
        },
        req.params.reviewId,
        req.body || {}
      );
      res.json({ success: true, data: updated });
    } catch (err) {
      handleAiError(res, err);
    }
  }
);
