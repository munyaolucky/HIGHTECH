import { Router, type Request, type Response } from 'express';
import { requirePortalAuth } from '../../middleware/auth.ts';
import { resolveModuleActor } from '../../lib/moduleActor.ts';
import { suggestMarks } from './ai-marking.service.ts';
import { isAiModelAvailable } from '../ai/ai-model.service.ts';

const router = Router();
router.use(requirePortalAuth);

const MARKER_ROLES = new Set(['ADMIN', 'SUPER_ADMIN', 'PRINCIPAL', 'REGISTRAR', 'ACADEMIC_DEAN', 'HOD', 'LECTURER', 'EXAMINATIONS_OFFICER']);

/**
 * Advisory AI marking suggestions. Always requires human approval before any
 * mark is applied; never writes results directly.
 */
router.post('/suggest', async (req: Request, res: Response) => {
  const actor = resolveModuleActor(req);
  if (!MARKER_ROLES.has(actor.role) && !actor.isStaff) {
    res.status(403).json({ success: false, error: 'Only examiners and lecturers can request AI marking suggestions.' });
    return;
  }
  const questionId = String(req.body?.questionId ?? '').trim();
  const answer = String(req.body?.answer ?? '').trim();
  const maxMarks = Number(req.body?.maxMarks ?? 0);
  if (!questionId || !answer || !Number.isFinite(maxMarks) || maxMarks <= 0) {
    res.status(400).json({ success: false, error: 'questionId, answer and a positive maxMarks are required.' });
    return;
  }
  const suggestion = await suggestMarks(
    questionId,
    answer.slice(0, 20000),
    maxMarks,
    req.body?.rubric ? String(req.body.rubric).slice(0, 5000) : undefined
  );
  res.json({
    success: true,
    data: { ...suggestion, aiAvailable: isAiModelAvailable() },
  });
});

export default router;
