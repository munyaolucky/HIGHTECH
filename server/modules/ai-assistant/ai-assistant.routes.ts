import { Router, type Request, type Response } from 'express';
import { getDb, saveDb } from '../../data/store.ts';
import { requireAuth, requirePermission } from '../../middleware/auth.ts';
import { createPublicChatRateLimiter } from '../ai/chatbot.routes.ts';
import { STAFF_PERMISSIONS } from '../staff/staff.permissions.ts';
import { generateAssistantReply } from './ai-assistant.service.ts';
import {
  ensureAiAssistantSlice,
  type KnowledgeDocumentStatus,
} from './ai-assistant.types.ts';
import {
  getKnowledgeQuotaStatus,
  KnowledgeQuotaExceededError,
  updateKnowledgeQuotaBytes,
} from './knowledge/knowledge-quota.service.ts';
import { searchPublishedKnowledge } from './knowledge/knowledge-search.service.ts';
import {
  deleteKnowledgeDocument,
  KnowledgeUploadError,
  updateKnowledgeDocumentStatus,
  uploadKnowledgeDocument,
} from './knowledge/knowledge-upload.service.ts';

const router = Router();
const rateLimit = createPublicChatRateLimiter(25, 60_000);
const MAX_UPLOAD_JSON_BYTES = 15 * 1024 * 1024; // Safety guard per single request body

// Public routes for HIGHTECH AI Assistant website widget
router.get('/public/config', (_req: Request, res: Response) => {
  const slice = ensureAiAssistantSlice(getDb());
  res.json({
    success: true,
    data: {
      enabled: slice.settings.enabled,
      assistantName: slice.settings.assistantName,
      welcomeMessageEn: slice.settings.welcomeMessageEn,
      welcomeMessageSw: slice.settings.welcomeMessageSw,
      supportOfficeLabel: slice.settings.supportOfficeLabel,
      admissionsPath: slice.settings.admissionsPath,
      portalLoginPath: slice.settings.portalLoginPath,
      quickQuestions: [
        'What programmes do you offer?',
        'How do I apply for admission?',
        'What are the intake dates?',
        'How do I verify a fee payment?',
      ],
      quickQuestionsSw: [
        'Mnatoa kozi gani?',
        'Je, ninaombaje udahili?',
        'Je, muhula mpya unaanza lini?',
      ],
    },
  });
});

router.get('/public/knowledge/search', (req: Request, res: Response) => {
  const query = String(req.query.q ?? '').trim();
  if (!query || query.length > 300) {
    res.status(400).json({ success: false, error: 'Provide a search query of 1-300 characters.' });
    return;
  }
  const slice = ensureAiAssistantSlice(getDb());
  res.json({ success: true, data: searchPublishedKnowledge(slice, query, 5) });
});

router.post('/public/chat', async (req: Request, res: Response) => {
  const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
  const retryAfter = rateLimit(clientIp);
  if (retryAfter > 0) {
    res.set('Retry-After', String(retryAfter)).status(429).json({
      success: false,
      error: 'Too many messages. Please wait a moment and try again.',
    });
    return;
  }

  const query = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
  const language = req.body?.language === 'sw' ? 'sw' : 'en';
  if (!query || query.length > 1500) {
    res.status(400).json({
      success: false,
      error: 'Please enter a question between 1 and 1500 characters.',
    });
    return;
  }

  const store = getDb();
  const slice = ensureAiAssistantSlice(store);
  if (!slice.settings.enabled) {
    res.status(503).json({
      success: false,
      error: 'The AI Assistant is currently offline. Please contact Admissions directly.',
    });
    return;
  }

  const reply = await generateAssistantReply(slice, { query, language });
  saveDb(store);
  res.status(reply.refusedPrivateLookup ? 422 : 200).json({
    success: !reply.refusedPrivateLookup,
    data: reply,
    error: reply.refusedPrivateLookup ? reply.answer : undefined,
  });
});

router.post('/public/feedback', (req: Request, res: Response) => {
  const rating = String(req.body?.rating ?? '').toUpperCase();
  if (rating !== 'HELPFUL' && rating !== 'NOT_HELPFUL') {
    res.status(400).json({ success: false, error: 'Rating must be HELPFUL or NOT_HELPFUL.' });
    return;
  }
  const store = getDb();
  const slice = ensureAiAssistantSlice(store);
  if (rating === 'HELPFUL') {
    slice.feedback.helpful += 1;
  } else {
    slice.feedback.notHelpful += 1;
  }
  saveDb(store);
  res.json({ success: true, data: slice.feedback });
});

// Admin Knowledge Space & AI Assistant Management routes
router.get(
  '/admin/dashboard',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.AI_ASSISTANT_MANAGE),
  (_req: Request, res: Response) => {
    const slice = ensureAiAssistantSlice(getDb());
    const quota = getKnowledgeQuotaStatus(slice);
    res.json({
      success: true,
      data: {
        settings: slice.settings,
        quota,
        metrics: {
          totalDocuments: slice.documents.length,
          publishedDocuments: slice.documents.filter((d) => d.status === 'PUBLISHED').length,
          indexedDocuments: slice.documents.filter((d) => d.indexed).length,
          totalChunks: slice.chunks.length,
          totalQuestionsAsked: slice.totalQuestionsAsked,
          openUnansweredCount: slice.unansweredQueries.filter((u) => u.status === 'OPEN').length,
          feedback: slice.feedback,
        },
        aiModelConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
      },
    });
  }
);

router.get(
  '/admin/knowledge',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.AI_ASSISTANT_MANAGE),
  (_req: Request, res: Response) => {
    const slice = ensureAiAssistantSlice(getDb());
    res.json({
      success: true,
      data: {
        quota: getKnowledgeQuotaStatus(slice),
        documents: slice.documents,
      },
    });
  }
);

router.post(
  '/admin/knowledge/upload',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.AI_KNOWLEDGE_UPLOAD),
  (req: Request, res: Response) => {
    try {
      const contentBase64 =
        typeof req.body?.contentBase64 === 'string' ? req.body.contentBase64 : '';
      const plainText = typeof req.body?.textContent === 'string' ? req.body.textContent : '';
      const fileName = String(req.body?.fileName ?? '').trim();

      let buffer: Buffer;
      if (contentBase64) {
        const cleaned = contentBase64.replace(/^data:[^;]+;base64,/, '');
        if (cleaned.length > MAX_UPLOAD_JSON_BYTES * 1.4) {
          res.status(413).json({ success: false, error: 'Single upload exceeds maximum request limit (15 MB).' });
          return;
        }
        buffer = Buffer.from(cleaned, 'base64');
      } else {
        buffer = Buffer.from(plainText, 'utf8');
      }

      const store = getDb();
      const slice = ensureAiAssistantSlice(store);
      const staff = req.staffUser!;
      const doc = uploadKnowledgeDocument(slice, {
        title: String(req.body?.title ?? ''),
        fileName,
        mimeType: req.body?.mimeType ? String(req.body.mimeType) : undefined,
        category: req.body?.category ? String(req.body.category) : 'GENERAL',
        buffer,
        status: req.body?.publishImmediately ? 'PUBLISHED' : 'DRAFT',
        actorId: staff.id,
        actorName: staff.fullName,
      });
      saveDb(store);
      res.status(201).json({
        success: true,
        data: {
          document: doc,
          quota: getKnowledgeQuotaStatus(slice),
        },
      });
    } catch (err) {
      if (err instanceof KnowledgeQuotaExceededError) {
        res.status(err.statusCode).json({
          success: false,
          code: 'KNOWLEDGE_QUOTA_EXCEEDED',
          error: err.message,
          quota: err.quota,
        });
        return;
      }
      if (err instanceof KnowledgeUploadError) {
        res.status(err.statusCode).json({ success: false, error: err.message });
        return;
      }
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'Failed to upload knowledge document.',
      });
    }
  }
);

router.patch(
  '/admin/knowledge/:documentId',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.AI_KNOWLEDGE_PUBLISH),
  (req: Request, res: Response) => {
    try {
      const status = String(req.body?.status ?? '').toUpperCase() as KnowledgeDocumentStatus;
      if (!['DRAFT', 'PUBLISHED', 'ARCHIVED'].includes(status)) {
        res.status(400).json({
          success: false,
          error: 'Status must be DRAFT, PUBLISHED, or ARCHIVED.',
        });
        return;
      }
      const store = getDb();
      const slice = ensureAiAssistantSlice(store);
      const doc = updateKnowledgeDocumentStatus(slice, String(req.params.documentId), status);
      saveDb(store);
      res.json({
        success: true,
        data: {
          document: doc,
          quota: getKnowledgeQuotaStatus(slice),
        },
      });
    } catch (err) {
      if (err instanceof KnowledgeUploadError) {
        res.status(err.statusCode).json({ success: false, error: err.message });
        return;
      }
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'Failed to update document status.',
      });
    }
  }
);

router.delete(
  '/admin/knowledge/:documentId',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.AI_KNOWLEDGE_PUBLISH),
  (req: Request, res: Response) => {
    try {
      const store = getDb();
      const slice = ensureAiAssistantSlice(store);
      const removed = deleteKnowledgeDocument(slice, String(req.params.documentId));
      saveDb(store);
      res.json({
        success: true,
        data: {
          removedId: removed.id,
          quota: getKnowledgeQuotaStatus(slice),
        },
      });
    } catch (err) {
      if (err instanceof KnowledgeUploadError) {
        res.status(err.statusCode).json({ success: false, error: err.message });
        return;
      }
      res.status(500).json({
        success: false,
        error: err instanceof Error ? err.message : 'Failed to delete document.',
      });
    }
  }
);

router.get(
  '/admin/unanswered',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.AI_ASSISTANT_MANAGE),
  (_req: Request, res: Response) => {
    const slice = ensureAiAssistantSlice(getDb());
    res.json({ success: true, data: slice.unansweredQueries });
  }
);

router.patch(
  '/admin/unanswered/:queryId',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.AI_ASSISTANT_MANAGE),
  (req: Request, res: Response) => {
    const store = getDb();
    const slice = ensureAiAssistantSlice(store);
    const item = slice.unansweredQueries.find((u) => u.id === String(req.params.queryId));
    if (!item) {
      res.status(404).json({ success: false, error: 'Unanswered query not found.' });
      return;
    }
    item.status = req.body?.status === 'OPEN' ? 'OPEN' : 'RESOLVED';
    item.resolutionNote = req.body?.resolutionNote
      ? String(req.body.resolutionNote).trim()
      : item.resolutionNote;
    saveDb(store);
    res.json({ success: true, data: item });
  }
);

router.put(
  '/admin/settings',
  requireAuth,
  requirePermission(STAFF_PERMISSIONS.AI_ASSISTANT_MANAGE),
  (req: Request, res: Response) => {
    try {
      const store = getDb();
      const slice = ensureAiAssistantSlice(store);
      const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
        string,
        unknown
      >;

      if (body.quotaMb !== undefined) {
        const perms = req.staffUser?.permissions ?? [];
        if (!perms.includes(STAFF_PERMISSIONS.AI_KNOWLEDGE_QUOTA_CONFIGURE)) {
          res.status(403).json({
            success: false,
            error: 'Changing the AI Knowledge Space storage quota requires AI_KNOWLEDGE_QUOTA_CONFIGURE permission.',
          });
          return;
        }
        updateKnowledgeQuotaBytes(slice, Number(body.quotaMb) * 1024 * 1024);
      }

      if (typeof body.enabled === 'boolean') slice.settings.enabled = body.enabled;
      if (typeof body.assistantName === 'string' && body.assistantName.trim()) {
        slice.settings.assistantName = body.assistantName.trim().slice(0, 80);
      }
      if (typeof body.welcomeMessageEn === 'string' && body.welcomeMessageEn.trim()) {
        slice.settings.welcomeMessageEn = body.welcomeMessageEn.trim().slice(0, 400);
      }
      if (typeof body.welcomeMessageSw === 'string' && body.welcomeMessageSw.trim()) {
        slice.settings.welcomeMessageSw = body.welcomeMessageSw.trim().slice(0, 400);
      }
      saveDb(store);
      res.json({
        success: true,
        data: {
          settings: slice.settings,
          quota: getKnowledgeQuotaStatus(slice),
        },
      });
    } catch (err) {
      res.status(400).json({
        success: false,
        error: err instanceof Error ? err.message : 'Unable to update AI Assistant settings.',
      });
    }
  }
);

export default router;
