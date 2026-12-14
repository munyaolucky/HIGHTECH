import { Router, type Request, type Response } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { aiGenerate, getAvailableProviders } from './ai.gateway.js';

const router = Router();
router.use(requireAuth);

router.get('/providers', (_req: Request, res: Response) => {
  res.json({ success: true, data: { providers: getAvailableProviders() } });
});

router.post('/generate', async (req: Request, res: Response) => {
  const prompt = typeof req.body?.prompt === 'string' ? req.body.prompt.trim() : '';
  if (!prompt) {
    res.status(400).json({ success: false, error: 'prompt required' });
    return;
  }
  const preferred = typeof req.body?.provider === 'string' ? req.body.provider : undefined;
  try {
    const result = await aiGenerate(
      {
        prompt,
        systemInstruction: typeof req.body?.systemInstruction === 'string' ? req.body.systemInstruction : undefined,
        maxOutputTokens: typeof req.body?.maxOutputTokens === 'number' ? req.body.maxOutputTokens : undefined,
        temperature: typeof req.body?.temperature === 'number' ? req.body.temperature : undefined,
        model: typeof req.body?.model === 'string' ? req.body.model : undefined,
      },
      preferred as any
    );
    res.json({ success: true, data: result });
  } catch (err) {
    res.status(502).json({ success: false, error: err instanceof Error ? err.message : 'AI generation failed' });
  }
});

export default router;
