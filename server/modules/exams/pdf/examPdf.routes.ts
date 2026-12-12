import { Router, type Request, type Response } from 'express';
import { requireAuth, requirePermission, requirePortalAuth } from '../../../middleware/auth.ts';
import { STAFF_PERMISSIONS } from '../../staff/staff.permissions.ts';
import { SecureExamHttpError } from '../secure/secureExam.service.ts';
import { resolveStudentIdentity } from '../secure/secureExam.routes.ts';
import { examPdfService, type ExamPdfActor } from './examPdf.service.ts';

function actorFromStaff(req: Request): ExamPdfActor {
  if (!req.staffUser) throw new SecureExamHttpError(401, 'Staff authentication required.');
  return { id: req.staffUser.id, name: req.staffUser.fullName, role: req.staffUser.role ?? 'STAFF' };
}

function requireQuestionPaperPermission(req: Request, res: Response, next: () => void): void {
  const permission = req.query.allowDraft === 'true'
    ? STAFF_PERMISSIONS.EXAM_AI_REVIEW
    : STAFF_PERMISSIONS.EXAMINATIONS_MANAGE;
  if (!req.staffUser) {
    res.status(401).json({ success: false, error: 'Staff authentication required.' });
    return;
  }
  if (!req.staffUser.permissions.includes(permission)) {
    res.status(403).json({ success: false, error: `Access denied. Requires ${permission} permission.` });
    return;
  }
  next();
}

function sendPdf(res: Response, filename: string, bytes: Uint8Array): void {
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename.replace(/[\r\n"\\]/g, '_')}"`);
  res.setHeader('Content-Length', String(bytes.byteLength));
  res.setHeader('Cache-Control', 'private, no-store, no-cache, must-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.status(200).end(Buffer.from(bytes));
}

function handleError(res: Response, error: unknown): void {
  if (error instanceof SecureExamHttpError) {
    res.status(error.statusCode).json({ success: false, error: error.message });
    return;
  }
  const message = error instanceof Error ? error.message : 'Unable to generate examination PDF.';
  res.status(500).json({ success: false, error: message });
}

/** Student-owned PDF downloads. Every request is scoped to portal identity. */
export const studentExamPdfRoutes = Router();
studentExamPdfRoutes.use(requirePortalAuth);

studentExamPdfRoutes.get('/available', (req, res) => {
  try {
    const identity = resolveStudentIdentity(req);
    res.json({ success: true, data: examPdfService.listDownloadableStudentPapers(identity.studentId) });
  } catch (error) { handleError(res, error); }
});

studentExamPdfRoutes.get('/sessions/:sessionId/marked-paper', (req, res) => {
  try {
    const identity = resolveStudentIdentity(req);
    const actor: ExamPdfActor = { id: identity.studentId, name: identity.studentName, role: 'STUDENT' };
    const result = examPdfService.markedPaper(String(req.params.sessionId), identity.studentId, actor);
    sendPdf(res, result.filename, result.bytes);
  } catch (error) { handleError(res, error); }
});

/** Staff-only PDF operations. Fine-grained existing examination permissions apply. */
export const staffExamPdfRoutes = Router();
staffExamPdfRoutes.use(requireAuth);

staffExamPdfRoutes.get(
  '/:examId/question-paper',
  requireQuestionPaperPermission,
  (req, res) => {
    try {
      const allowDraft = req.query.allowDraft === 'true';
      const result = examPdfService.questionPaper(String(req.params.examId), actorFromStaff(req), { allowDraft });
      sendPdf(res, result.filename, result.bytes);
    } catch (error) { handleError(res, error); }
  }
);

staffExamPdfRoutes.get(
  '/:examId/answer-key',
  requirePermission(STAFF_PERMISSIONS.EXAM_MARK),
  (req, res) => {
    try {
      const result = examPdfService.answerKey(String(req.params.examId), actorFromStaff(req));
      sendPdf(res, result.filename, result.bytes);
    } catch (error) { handleError(res, error); }
  }
);

staffExamPdfRoutes.get(
  '/:examId/marking-report',
  requirePermission(STAFF_PERMISSIONS.ANALYTICS_EXAMS_VIEW),
  (req, res) => {
    try {
      const result = examPdfService.markingReport(String(req.params.examId), actorFromStaff(req));
      sendPdf(res, result.filename, result.bytes);
    } catch (error) { handleError(res, error); }
  }
);

staffExamPdfRoutes.get(
  '/sessions/:sessionId/marked-paper',
  requirePermission(STAFF_PERMISSIONS.EXAM_MARK),
  (req, res) => {
    try {
      const result = examPdfService.staffMarkedPaper(String(req.params.sessionId), actorFromStaff(req), {
        includeMarkerDetails: true,
        includeExplanations: String(req.query.includeExplanations ?? 'true') !== 'false',
      });
      sendPdf(res, result.filename, result.bytes);
    } catch (error) { handleError(res, error); }
  }
);

staffExamPdfRoutes.get(
  '/:examId/examination-pack',
  requirePermission(STAFF_PERMISSIONS.EXAMINATIONS_MANAGE),
  requirePermission(STAFF_PERMISSIONS.EXAM_MARK),
  (req, res) => {
    try {
      const result = examPdfService.examinationPack(String(req.params.examId), actorFromStaff(req));
      sendPdf(res, result.filename, result.bytes);
    } catch (error) { handleError(res, error); }
  }
);
