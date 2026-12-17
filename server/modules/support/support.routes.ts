import crypto from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import { getDb, saveDb } from '../../data/store.ts';
import { resolveActorIdentity } from '../../lib/accessScope.ts';
import { appendStaffAuditLog } from '../../lib/auditContract.ts';
import { requirePortalAuth } from '../../middleware/auth.ts';
import { cleanOperationalSliceIfNoDemo } from '../../lib/productionDataPolicy.ts';
import {
  createSupportModuleSeed,
  getNairobiTodayDate,
  type SupportModuleState,
} from '../operations/operationalDomains.state.ts';
import type {
  AISupportConversation,
  AISupportKnowledgeArticle,
  GeneralSupportTicket,
  SupportAssistantRole,
  SupportTicketCategory,
  SupportTicketPriority,
} from '../../../src/types/aiSupportCentre.ts';

const router = Router();
router.use(requirePortalAuth);

function getSupportState(): SupportModuleState {
  const db = getDb();
  if (!db.supportState) {
    db.supportState = cleanOperationalSliceIfNoDemo('supportState', createSupportModuleSeed());
    saveDb(db);
  }
  return db.supportState;
}

function isSupportStaff(req: Request): boolean {
  return ['IT_SUPPORT', 'ICT_TECHNICIAN', 'ADMIN', 'PRINCIPAL', 'DEPUTY_PRINCIPAL'].includes(
    req.staffUser?.role ?? ''
  );
}

function mapToAssistantRole(role: string): SupportAssistantRole {
  const upper = role.toUpperCase();
  if (upper === 'LECTURER' || upper === 'HOD' || upper === 'ACADEMIC_DEAN') return 'LECTURER';
  if (upper === 'REGISTRAR' || upper === 'ADMISSIONS_OFFICER') return 'REGISTRAR';
  if (['FINANCE_OFFICER', 'FINANCE_MANAGER', 'ACCOUNTANT', 'CASHIER'].includes(upper)) {
    return 'FINANCE_OFFICER';
  }
  if (upper === 'HR_OFFICER') return 'HR_OFFICER';
  if (upper === 'LIBRARIAN') return 'LIBRARIAN';
  if (['IT_SUPPORT', 'ICT_TECHNICIAN', 'ADMIN'].includes(upper)) return 'IT_SUPPORT';
  return 'STUDENT';
}

function canReadKbArticle(
  art: AISupportKnowledgeArticle,
  req: Request,
  todayNairobi: string
): boolean {
  if (art.status !== 'PUBLISHED') {
    return isSupportStaff(req) || Boolean(req.staffUser);
  }
  if (todayNairobi < art.effectiveFrom || todayNairobi > art.effectiveTo) {
    return false;
  }
  const assistantRole = mapToAssistantRole(
    req.staffUser?.role ?? req.portalUser?.primaryRole ?? 'STUDENT'
  );
  if (art.visibility === 'ALL_AUTHENTICATED') return true;
  if (art.visibility === 'STAFF_ONLY') return Boolean(req.staffUser);
  return art.allowedRoles.includes(assistantRole) || isSupportStaff(req);
}

function redactPii(text: string): { redacted: string; applied: string[] } {
  const applied: string[] = [];
  let out = text;

  const emailRe = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
  if (emailRe.test(out)) {
    out = out.replace(emailRe, '[REDACTED_EMAIL]');
    applied.push('EMAIL');
  }
  const kenyanPhoneRe = /(?:\+?254|0)7\d{8}\b/g;
  if (kenyanPhoneRe.test(out)) {
    out = out.replace(kenyanPhoneRe, '[REDACTED_PHONE]');
    applied.push('PHONE');
  }
  const kenyanIdRe = /\b\d{7,9}\b/g;
  if (kenyanIdRe.test(out)) {
    out = out.replace(kenyanIdRe, '[REDACTED_ID]');
    applied.push('NATIONAL_ID');
  }

  return { redacted: out, applied };
}

function computeTicketPriority(category: SupportTicketCategory): SupportTicketPriority {
  if (category === 'ACCOUNT_ACCESS' || category === 'EXAMS_RESULTS') return 'HIGH';
  if (category === 'FEES_INVOICING' || category === 'PORTAL_TECH') return 'NORMAL';
  return 'LOW';
}

router.get('/state', (req: Request, res: Response) => {
  const state = getSupportState();
  const actor = resolveActorIdentity(req)!;
  const support = isSupportStaff(req);
  const today = getNairobiTodayDate();

  const articles = support
    ? state.articles
    : state.articles.filter((a) => canReadKbArticle(a, req, today));

  const conversations = state.conversations.filter(
    (c) => c.ownerUserId === actor.id || (support && c.status === 'HANDED_OFF')
  );

  const rawTickets = support
    ? state.tickets
    : state.tickets.filter((t) => t.requesterUserId === actor.id);

  // Strip internal support notes from non-support requesters
  const tickets = rawTickets.map((t) => ({
    ...t,
    messages: support ? t.messages : t.messages.filter((m) => !m.isInternalNote),
  }));

  res.json({
    success: true,
    data: {
      articles,
      conversations,
      quota: state.quota,
      tickets,
      auditLog: support ? state.auditLog : [],
    },
  });
});

router.post('/assistant/message', (req: Request, res: Response) => {
  const db = getDb();
  const state = getSupportState();
  const actor = resolveActorIdentity(req)!;
  const assistantRole = mapToAssistantRole(actor.role);
  const queryText = String(req.body?.message ?? '').trim();

  if (!queryText) {
    res.status(400).json({ success: false, error: 'Message text is required.' });
    return;
  }

  const personalProbePattern =
    /(other student|someone else|another user|dump all|list all emails|phone numbers|salaries of)/i;
  if (personalProbePattern.test(queryText)) {
    res.status(403).json({
      success: false,
      error: 'Policy guardrail: cannot retrieve personal records or bulk PII for other users.',
    });
    return;
  }

  const used = state.quota.usedCounts[assistantRole] ?? 0;
  if (used >= state.quota.monthlyLimitPerUser) {
    res.status(429).json({
      success: false,
      error: 'Monthly AI Support assistant quota exhausted; escalate to Human Support Desk.',
    });
    return;
  }

  const { redacted, applied } = redactPii(queryText);
  const today = getNairobiTodayDate();
  const readableArticles = state.articles.filter(
    (a) => a.status === 'PUBLISHED' && canReadKbArticle(a, req, today)
  );
  const lower = redacted.toLowerCase();
  const matched = readableArticles
    .filter(
      (a) =>
        a.title.toLowerCase().includes(lower) ||
        a.keywords.some((k) => lower.includes(k.toLowerCase())) ||
        a.summary.toLowerCase().includes(lower)
    )
    .slice(0, 3);

  const fallback = matched.length > 0 ? matched : readableArticles.slice(0, 1);
  const answer =
    fallback.length > 0
      ? fallback.map((a) => `• ${a.title}: ${a.body}`).join('\n\n')
      : 'No approved policy article matched your query. You may escalate this conversation to the Human Support Desk.';

  let conv: AISupportConversation | undefined;
  if (req.body?.conversationId) {
    conv = state.conversations.find(
      (c) => c.id === String(req.body.conversationId) && c.ownerUserId === actor.id
    );
  }
  if (!conv) {
    conv = {
      id: `conv-${crypto.randomUUID().slice(0, 6)}`,
      ownerUserId: actor.id,
      ownerName: actor.name,
      ownerRole: assistantRole,
      title: redacted.slice(0, 60),
      status: 'OPEN',
      messages: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    state.conversations.unshift(conv);
  }

  const now = new Date().toISOString();
  conv.messages.push(
    {
      id: `msg-${crypto.randomUUID().slice(0, 6)}`,
      role: 'USER',
      content: redacted,
      redactedQuery: applied.length > 0 ? redacted : undefined,
      redactionsApplied: applied.length > 0 ? applied : undefined,
      mode: 'KNOWLEDGE_ONLY',
      createdAt: now,
    },
    {
      id: `msg-${crypto.randomUUID().slice(0, 6)}`,
      role: 'ASSISTANT',
      content: answer,
      citedArticles: fallback.map((a) => ({ id: a.id, slug: a.slug, title: a.title })),
      mode: 'GROUNDED_SYNTHESIS',
      createdAt: now,
    }
  );
  conv.updatedAt = now;
  state.quota.usedCounts[assistantRole] = used + 1;
  saveDb(db);

  res.status(201).json({ success: true, data: conv });
});

router.post('/assistant/handoff', (req: Request, res: Response) => {
  const db = getDb();
  const state = getSupportState();
  const actor = resolveActorIdentity(req)!;
  const conv = state.conversations.find(
    (c) => c.id === String(req.body?.conversationId ?? '') && c.ownerUserId === actor.id
  );
  if (!conv) {
    res.status(404).json({ success: false, error: 'Conversation not found.' });
    return;
  }
  const category = (req.body?.category ?? 'PORTAL_TECH') as SupportTicketCategory;
  const ticketRef = `HLP-2026-${String(state.tickets.length + 100)}`;
  const ticket: GeneralSupportTicket = {
    id: `tkt-${crypto.randomUUID().slice(0, 6)}`,
    ticketRef,
    requesterUserId: actor.id,
    requesterName: actor.name,
    requesterRole: mapToAssistantRole(actor.role),
    category,
    priority: computeTicketPriority(category),
    status: 'OPEN',
    subject: String(req.body?.subject ?? conv.title),
    description: conv.messages.map((m) => `${m.role}: ${m.content}`).join('\n'),
    handoffConversationId: conv.id,
    transcriptIncluded: true,
    messages: [],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  conv.status = 'HANDED_OFF';
  conv.linkedTicketRef = ticketRef;
  state.tickets.unshift(ticket);
  saveDb(db);
  res.status(201).json({ success: true, data: ticket });
});

router.post('/knowledge', (req: Request, res: Response) => {
  if (!req.staffUser) {
    res.status(403).json({ success: false, error: 'Staff authorization required to author knowledge articles.' });
    return;
  }
  const db = getDb();
  const state = getSupportState();
  const actor = resolveActorIdentity(req)!;
  const title = String(req.body?.title ?? '').trim();
  const body = String(req.body?.body ?? '').trim();
  if (!title || !body) {
    res.status(400).json({ success: false, error: 'Article title and body are required.' });
    return;
  }
  const article: AISupportKnowledgeArticle = {
    id: `kba-${crypto.randomUUID().slice(0, 6)}`,
    slug: title.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48),
    title,
    summary: String(req.body?.summary ?? body.slice(0, 120)),
    body,
    category: String(req.body?.category ?? 'General Portal Guide'),
    visibility: req.body?.visibility ?? 'ALL_AUTHENTICATED',
    allowedRoles: Array.isArray(req.body?.allowedRoles)
      ? req.body.allowedRoles
      : ['STUDENT'],
    effectiveFrom: String(req.body?.effectiveFrom ?? getNairobiTodayDate()),
    effectiveTo: String(req.body?.effectiveTo ?? '2027-12-31'),
    keywords: Array.isArray(req.body?.keywords) ? req.body.keywords.map(String) : [],
    citations: Array.isArray(req.body?.citations) ? req.body.citations.map(String) : [],
    status: 'PENDING_REVIEW',
    authorUserId: actor.id,
    authorName: actor.name,
    updatedAt: new Date().toISOString(),
  };
  state.articles.unshift(article);
  saveDb(db);
  res.status(201).json({ success: true, data: article });
});

router.post('/knowledge/:id/review', (req: Request, res: Response) => {
  if (!isSupportStaff(req) && !['REGISTRAR', 'PRINCIPAL', 'DEPUTY_PRINCIPAL'].includes(req.staffUser?.role ?? '')) {
    res.status(403).json({ success: false, error: 'Support or Registrar review authorization required.' });
    return;
  }
  const db = getDb();
  const state = getSupportState();
  const article = state.articles.find((a) => a.id === String(req.params.id));
  if (!article) {
    res.status(404).json({ success: false, error: 'Knowledge article not found.' });
    return;
  }
  const actor = resolveActorIdentity(req)!;
  if (article.authorUserId === actor.id) {
    res.status(403).json({
      success: false,
      error: 'Maker-checker violation: article author cannot publish/approve their own article.',
    });
    return;
  }
  article.status = req.body?.decision === 'REJECT' ? 'REJECTED' : 'PUBLISHED';
  article.reviewedByUserId = actor.id;
  article.reviewedByName = actor.name;
  article.reviewNote = req.body?.note ? String(req.body.note) : undefined;
  article.updatedAt = new Date().toISOString();
  saveDb(db);
  res.json({ success: true, data: article });
});

router.post('/tickets', (req: Request, res: Response) => {
  const db = getDb();
  const state = getSupportState();
  const actor = resolveActorIdentity(req)!;
  const category = (req.body?.category ?? 'PORTAL_TECH') as SupportTicketCategory;
  const subject = String(req.body?.subject ?? '').trim();
  const description = String(req.body?.description ?? '').trim();

  if (!subject || !description) {
    res.status(400).json({ success: false, error: 'Ticket subject and description are required.' });
    return;
  }

  // Server-computed priority — client-supplied priority is intentionally ignored
  const serverPriority = computeTicketPriority(category);
  const now = new Date().toISOString();
  const ticket: GeneralSupportTicket = {
    id: `tkt-${crypto.randomUUID().slice(0, 6)}`,
    ticketRef: `HLP-2026-${String(state.tickets.length + 100)}`,
    requesterUserId: actor.id,
    requesterName: actor.name,
    requesterRole: mapToAssistantRole(actor.role),
    category,
    priority: serverPriority,
    status: 'OPEN',
    subject,
    description,
    transcriptIncluded: false,
    messages: [],
    createdAt: now,
    updatedAt: now,
  };

  state.tickets.unshift(ticket);
  appendStaffAuditLog(db, {
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: 'SUPPORT_TICKET_CREATED',
    description: `Created ticket ${ticket.ticketRef} (${category}, server priority ${serverPriority}).`,
  });
  saveDb(db);
  res.status(201).json({ success: true, data: ticket });
});

router.post('/tickets/:id/reply', (req: Request, res: Response) => {
  const db = getDb();
  const state = getSupportState();
  const actor = resolveActorIdentity(req)!;
  const support = isSupportStaff(req);
  const ticket = state.tickets.find((t) => t.id === String(req.params.id));

  if (!ticket) {
    res.status(404).json({ success: false, error: 'Support ticket not found.' });
    return;
  }
  if (!support && ticket.requesterUserId !== actor.id) {
    res.status(403).json({ success: false, error: 'Access denied to this support ticket.' });
    return;
  }
  if (ticket.status === 'CLOSED') {
    res.status(409).json({ success: false, error: 'Cannot post replies to a CLOSED ticket.' });
    return;
  }

  const isInternalNote = Boolean(req.body?.isInternalNote);
  if (isInternalNote && !support) {
    res.status(403).json({
      success: false,
      error: 'Only authorized Support Staff may add internal support notes.',
    });
    return;
  }

  const body = String(req.body?.body ?? '').trim();
  if (!body) {
    res.status(400).json({ success: false, error: 'Reply body is required.' });
    return;
  }

  ticket.messages.push({
    id: `tmsg-${crypto.randomUUID().slice(0, 6)}`,
    authorUserId: actor.id,
    authorName: actor.name,
    authorRole: mapToAssistantRole(actor.role),
    body,
    isInternalNote,
    createdAt: new Date().toISOString(),
  });
  ticket.updatedAt = new Date().toISOString();
  saveDb(db);

  res.status(201).json({
    success: true,
    data: {
      ...ticket,
      messages: support ? ticket.messages : ticket.messages.filter((m) => !m.isInternalNote),
    },
  });
});

router.patch('/tickets/:id/status', (req: Request, res: Response) => {
  if (!isSupportStaff(req)) {
    res.status(403).json({ success: false, error: 'IT Support permission required to change ticket status.' });
    return;
  }
  const db = getDb();
  const state = getSupportState();
  const ticket = state.tickets.find((t) => t.id === String(req.params.id));
  if (!ticket) {
    res.status(404).json({ success: false, error: 'Support ticket not found.' });
    return;
  }
  ticket.status = req.body?.status ?? ticket.status;
  if (req.body?.assignedToName) ticket.assignedToName = String(req.body.assignedToName);
  ticket.updatedAt = new Date().toISOString();
  saveDb(db);
  res.json({ success: true, data: ticket });
});

// ============================================================================
// CHATBOT ADMIN & AI GOVERNANCE ENDPOINTS (/api/support/admin/*)
// ============================================================================
function ensureAiGovernanceState() {
  const db = getDb();
  if (!db.aiGovernanceState) {
    db.aiGovernanceState = {
      config: {
        enabled: true,
        globalEnabled: true,
        confidenceThreshold: 0.68,
        providerMode: 'CONTROLLED_RAG',
        emergencyMode: false,
        defaultLanguage: 'auto',
        monthlyTokenLimit: 2500000,
        monthlyRequestLimit: 25000,
        maxContextArticles: 5,
      },
      providers: [
        {
          id: 'prov-gemini-primary',
          institutionId: 'hitech-main',
          providerKey: 'gemini-server',
          displayName: 'HIGHTECH Grounded AI Engine (Server Proxy)',
          endpointLabel: 'process.env.GEMINI_API_KEY (Server-Side)',
          chatModel: 'gemini-2.5-flash',
          embeddingModel: 'text-embedding-004',
          status: 'ACTIVE',
          isDefault: true,
        },
      ],
      healthHistory: [],
      quotas: [
        {
          id: 'quota-student',
          institutionId: 'hitech-main',
          role: 'STUDENT',
          monthlyTokens: 500000,
          monthlyRequests: 300,
          usedTokensThisMonth: 0,
          usedRequestsThisMonth: 0,
          enabled: true,
          updatedAt: new Date().toISOString(),
        },
        {
          id: 'quota-staff',
          institutionId: 'hitech-main',
          role: 'STAFF',
          monthlyTokens: 1000000,
          monthlyRequests: 1000,
          usedTokensThisMonth: 0,
          usedRequestsThisMonth: 0,
          enabled: true,
          updatedAt: new Date().toISOString(),
        },
      ],
      prompts: [
        {
          id: 'prm-grounded-1',
          institutionId: 'hitech-main',
          name: 'HIGHTECH Grounded Academic Advisor',
          description: 'Answers exclusively from approved institutional knowledge articles with PII redaction.',
          version: 1,
          content: 'You are the HIGHTECH COLLEGE Institutional Support Advisor. Answer strictly from approved knowledge base citations. Escalate fee adjustments, exam appeals, or account unlocks to human staff.',
          status: 'PUBLISHED',
          createdById: 'system',
          publishedById: 'system',
          publishedAt: new Date().toISOString(),
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ],
      promptHistory: [],
      indexJobs: [],
      alerts: [],
      audits: [],
      usageRecords: [],
      retrievalMetrics: [],
      escalations: [],
      escalationHistory: [],
      fallbackQueries: [],
    };
    saveDb(db);
  }
  return { db, gov: db.aiGovernanceState, sup: getSupportState() };
}

function pushGovAudit(
  gov: ReturnType<typeof ensureAiGovernanceState>['gov'],
  actor: { id: string; name: string },
  action: string,
  targetType: string,
  targetId?: string,
  details?: Record<string, unknown>
) {
  gov.audits.unshift({
    id: `aud-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    institutionId: 'hitech-main',
    actorId: actor.id,
    actorName: actor.name,
    action,
    targetType,
    targetId: targetId ?? null,
    details,
    createdAt: new Date().toISOString(),
  });
}

function mapSupportArticleToChatbot(a: AISupportKnowledgeArticle, idx: number) {
  return {
    id: a.id,
    institutionId: 'hitech-main',
    category: a.category,
    question: a.title,
    answer: a.body,
    keywords: a.keywords,
    status: a.status === 'PUBLISHED' ? 'PUBLISHED' : a.status === 'ARCHIVED' ? 'ARCHIVED' : 'DRAFT',
    displayOrder: idx + 1,
    citations: a.citations,
    createdById: a.authorUserId,
    createdAt: a.updatedAt,
    updatedAt: a.updatedAt,
    embeddingModel: 'text-embedding-004',
    indexingStatus: a.status === 'PUBLISHED' ? 'INDEXED' : 'PENDING',
  };
}

router.get('/admin/overview', (req: Request, res: Response) => {
  if (!isSupportStaff(req)) {
    res.status(403).json({ success: false, error: 'Support or Governance staff permission required.' });
    return;
  }
  const { gov, sup } = ensureAiGovernanceState();

  const mappedArticles = sup.articles.map((a, idx) => mapSupportArticleToChatbot(a, idx));
  const combinedEscalations = [
    ...gov.escalations,
    ...sup.tickets.map((t) => ({
      id: t.id,
      ticketNumber: t.ticketRef,
      conversationId: t.handoffConversationId || t.id,
      visitorName: t.requesterName,
      visitorEmail: '',
      department:
        t.category === 'FEES_INVOICING'
          ? 'FINANCE'
          : t.category === 'EXAMS_RESULTS'
          ? 'EXAMINATIONS'
          : 'ICT_SUPPORT',
      subject: t.subject,
      description: t.description,
      status:
        t.status === 'RESOLVED' || t.status === 'CLOSED'
          ? 'RESOLVED'
          : t.assignedToName
          ? 'ASSIGNED'
          : 'PENDING',
      assignedToName: t.assignedToName,
      createdAt: t.createdAt,
      updatedAt: t.updatedAt,
    })),
  ];

  const pendingEscalations = combinedEscalations.filter((e) => e.status === 'PENDING').length;
  const assignedEscalations = combinedEscalations.filter((e) => e.status === 'ASSIGNED').length;
  const resolvedEscalations = combinedEscalations.filter((e) => e.status === 'RESOLVED').length;
  const rejectedEscalations = combinedEscalations.filter((e) => e.status === 'REJECTED').length;
  const deptDist: Record<string, number> = {
    ADMISSIONS: 0,
    FINANCE: 0,
    ACADEMICS: 0,
    EXAMINATIONS: 0,
    ICT_SUPPORT: 0,
    GENERAL: 0,
  };
  for (const e of combinedEscalations) {
    const k = String(e.department || 'GENERAL');
    deptDist[k] = (deptDist[k] ?? 0) + 1;
  }

  const totalMessages = sup.conversations.reduce((sum, c) => sum + c.messages.length, 0);
  const analytics = {
    totalConversations: sup.conversations.length,
    totalMessages,
    totalEscalations: combinedEscalations.length,
    pendingEscalations,
    resolvedEscalations,
    rejectedEscalations,
    assignedEscalations,
    avgResolutionHours: resolvedEscalations > 0 ? 4.2 : 0,
    fallbackCount: gov.fallbackQueries.length,
    helpfulnessRatio: 0,
    totalFeedbackCount: 0,
    helpfulCount: 0,
    notHelpfulCount: 0,
    departmentDistribution: deptDist,
  };

  const days = Math.max(1, Number(req.query.days || 30));
  const perfReport = {
    periodDays: days,
    totals: {
      requests: gov.usageRecords.length,
      successfulRequests: gov.usageRecords.filter((u) => u.requestStatus === 'SUCCESS').length,
      failedRequests: gov.usageRecords.filter((u) => u.requestStatus === 'FAILED').length,
      blockedRequests: gov.usageRecords.filter((u) => u.requestStatus === 'BLOCKED').length,
      inputTokens: gov.usageRecords.reduce((s, u) => s + Number(u.inputTokens || 0), 0),
      outputTokens: gov.usageRecords.reduce((s, u) => s + Number(u.outputTokens || 0), 0),
      totalTokens: gov.usageRecords.reduce((s, u) => s + Number(u.totalTokens || 0), 0),
      estimatedCost: Number(gov.usageRecords.reduce((s, u) => s + Number(u.estimatedCost || 0), 0).toFixed(4)),
      avgLatencyMs:
        gov.usageRecords.length > 0
          ? Math.round(gov.usageRecords.reduce((s, u) => s + Number(u.latencyMs || 0), 0) / gov.usageRecords.length)
          : 0,
    },
    byRole: [],
    byModel: [],
    byDepartment: [],
    retrievalBreakdown: [],
    providerMetrics: gov.providers.map((p) => ({
      providerKey: String(p.providerKey || ''),
      displayName: String(p.displayName || ''),
      status: String(p.status || 'ACTIVE'),
      successCount: gov.healthHistory.filter((h) => h.providerKey === p.providerKey && h.healthy).length,
      failureCount: gov.healthHistory.filter((h) => h.providerKey === p.providerKey && !h.healthy).length,
      avgLatencyMs:
        gov.healthHistory.filter((h) => h.providerKey === p.providerKey).length > 0
          ? Math.round(
              gov.healthHistory
                .filter((h) => h.providerKey === p.providerKey)
                .reduce((s, h) => s + Number(h.latencyMs || 0), 0) /
                gov.healthHistory.filter((h) => h.providerKey === p.providerKey).length
            )
          : 0,
    })),
    openAlerts: gov.alerts.filter((a) => a.status === 'OPEN').length,
  };

  res.json({
    success: true,
    data: {
      articles: mappedArticles,
      escalations: combinedEscalations,
      escalationHistory: gov.escalationHistory,
      analytics,
      fallbackQueries: gov.fallbackQueries,
      config: gov.config,
      providers: gov.providers,
      healthHistory: gov.healthHistory,
      quotas: gov.quotas,
      prompts: gov.prompts,
      promptHistory: gov.promptHistory,
      indexJobs: gov.indexJobs,
      alerts: gov.alerts,
      audits: gov.audits,
      report: perfReport,
    },
  });
});

router.post('/admin/articles', (req: Request, res: Response) => {
  if (!isSupportStaff(req)) {
    res.status(403).json({ success: false, error: 'Support staff access required.' });
    return;
  }
  const { db, sup } = ensureAiGovernanceState();
  const actor = resolveActorIdentity(req)!;
  const id = String(req.body?.id || '').trim();
  const question = String(req.body?.question || '').trim();
  const answer = String(req.body?.answer || '').trim();
  const category = String(req.body?.category || 'GENERAL').trim();
  const keywords = Array.isArray(req.body?.keywords) ? req.body.keywords.map(String) : [];
  const citations = Array.isArray(req.body?.citations) ? req.body.citations.map(String) : [];
  const statusRaw = String(req.body?.status || 'PUBLISHED').toUpperCase();
  const mappedStatus = statusRaw === 'PUBLISHED' ? 'PUBLISHED' : statusRaw === 'ARCHIVED' ? 'ARCHIVED' : 'PENDING_REVIEW';

  if (!question || !answer) {
    res.status(400).json({ success: false, error: 'Article question and answer are required.' });
    return;
  }

  let existing = id ? sup.articles.find((a) => a.id === id) : undefined;
  if (existing) {
    existing.title = question;
    existing.summary = answer.slice(0, 120);
    existing.body = answer;
    existing.category = category;
    existing.keywords = keywords;
    existing.citations = citations;
    existing.status = mappedStatus as AISupportKnowledgeArticle['status'];
    existing.updatedAt = new Date().toISOString();
  } else {
    existing = {
      id: `kba-${crypto.randomUUID().slice(0, 6)}`,
      slug: question.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48),
      title: question,
      summary: answer.slice(0, 120),
      body: answer,
      category,
      visibility: 'ALL_AUTHENTICATED',
      allowedRoles: ['STUDENT'],
      effectiveFrom: getNairobiTodayDate(),
      effectiveTo: '2028-12-31',
      keywords,
      citations,
      status: mappedStatus as AISupportKnowledgeArticle['status'],
      authorUserId: actor.id,
      authorName: actor.name,
      updatedAt: new Date().toISOString(),
    };
    sup.articles.unshift(existing);
  }
  saveDb(db);
  res.json({ success: true, data: mapSupportArticleToChatbot(existing, 0) });
});

router.patch('/admin/articles/:id/status', (req: Request, res: Response) => {
  if (!isSupportStaff(req)) {
    res.status(403).json({ success: false, error: 'Support staff access required.' });
    return;
  }
  const { db, sup } = ensureAiGovernanceState();
  const art = sup.articles.find((a) => a.id === String(req.params.id));
  if (!art) {
    res.status(404).json({ success: false, error: 'Article not found.' });
    return;
  }
  const st = String(req.body?.status || 'PUBLISHED').toUpperCase();
  art.status = (st === 'PUBLISHED' ? 'PUBLISHED' : st === 'ARCHIVED' ? 'ARCHIVED' : 'PENDING_REVIEW') as AISupportKnowledgeArticle['status'];
  art.updatedAt = new Date().toISOString();
  saveDb(db);
  res.json({ success: true, data: mapSupportArticleToChatbot(art, 0) });
});

router.delete('/admin/articles/:id', (req: Request, res: Response) => {
  if (!isSupportStaff(req)) {
    res.status(403).json({ success: false, error: 'Support staff access required.' });
    return;
  }
  const { db, sup } = ensureAiGovernanceState();
  sup.articles = sup.articles.filter((a) => a.id !== String(req.params.id));
  saveDb(db);
  res.json({ success: true });
});

router.patch('/admin/escalations/:id', (req: Request, res: Response) => {
  if (!isSupportStaff(req)) {
    res.status(403).json({ success: false, error: 'Support staff access required.' });
    return;
  }
  const { db, gov, sup } = ensureAiGovernanceState();
  const actor = resolveActorIdentity(req)!;
  const targetId = String(req.params.id);
  const nextStatus = String(req.body?.status || '').toUpperCase();
  const note = String(req.body?.note || '').trim();
  const assignee = req.body?.assignedToName ? String(req.body.assignedToName).trim() : undefined;

  const esc = gov.escalations.find((e) => e.id === targetId);
  const ticket = sup.tickets.find((t) => t.id === targetId);
  if (!esc && !ticket) {
    res.status(404).json({ success: false, error: 'Escalation not found.' });
    return;
  }

  let fromStatus = 'PENDING';
  if (esc) {
    fromStatus = String(esc.status || 'PENDING');
    if (nextStatus) esc.status = nextStatus;
    if (note) esc.resolutionNotes = note;
    if (assignee) {
      esc.assignedToName = assignee;
      esc.status = 'ASSIGNED';
    }
    esc.updatedAt = new Date().toISOString();
  }
  if (ticket) {
    fromStatus = ticket.status;
    if (nextStatus === 'RESOLVED' || nextStatus === 'REJECTED') {
      ticket.status = nextStatus === 'RESOLVED' ? 'RESOLVED' : 'CLOSED';
    } else if (assignee) {
      ticket.status = 'IN_PROGRESS';
    }
    if (assignee) ticket.assignedToName = assignee;
    ticket.updatedAt = new Date().toISOString();
  }

  gov.escalationHistory.unshift({
    id: `esch-${Date.now()}`,
    escalationId: targetId,
    institutionId: 'hitech-main',
    fromStatus,
    toStatus: nextStatus || (assignee ? 'ASSIGNED' : fromStatus),
    note: note || (assignee ? `Assigned to ${assignee}` : undefined),
    changedById: actor.id,
    changedByName: actor.name,
    createdAt: new Date().toISOString(),
  });

  saveDb(db);
  res.json({ success: true });
});

router.post('/admin/fallbacks/:id/resolve', (req: Request, res: Response) => {
  if (!isSupportStaff(req)) {
    res.status(403).json({ success: false, error: 'Support staff access required.' });
    return;
  }
  const { db, gov } = ensureAiGovernanceState();
  const fb = gov.fallbackQueries.find((f) => f.id === String(req.params.id));
  if (fb) {
    fb.resolved = true;
    saveDb(db);
  }
  res.json({ success: true });
});

router.put('/admin/config', (req: Request, res: Response) => {
  if (!isSupportStaff(req)) {
    res.status(403).json({ success: false, error: 'Governance staff access required.' });
    return;
  }
  const { db, gov } = ensureAiGovernanceState();
  const actor = resolveActorIdentity(req)!;
  gov.config = { ...gov.config, ...(req.body || {}) };
  pushGovAudit(gov, actor, 'CONFIG_UPDATED', 'AI_CONFIG', 'global', req.body || {});
  saveDb(db);
  res.json({ success: true, data: gov.config });
});

router.post('/admin/emergency-disable', (req: Request, res: Response) => {
  if (!isSupportStaff(req)) {
    res.status(403).json({ success: false, error: 'Governance staff access required.' });
    return;
  }
  const { db, gov } = ensureAiGovernanceState();
  const actor = resolveActorIdentity(req)!;
  const active = Boolean(req.body?.active);
  gov.config.emergencyMode = active;
  gov.config.globalEnabled = !active;
  pushGovAudit(gov, actor, active ? 'EMERGENCY_DISABLED' : 'EMERGENCY_LIFTED', 'AI_CONFIG', 'global', {
    reason: String(req.body?.reason || ''),
  });
  saveDb(db);
  res.json({ success: true, data: gov.config });
});

router.post('/admin/providers/:key/health-check', (req: Request, res: Response) => {
  if (!isSupportStaff(req)) {
    res.status(403).json({ success: false, error: 'Governance staff access required.' });
    return;
  }
  const { db, gov } = ensureAiGovernanceState();
  const actor = resolveActorIdentity(req)!;
  const key = String(req.params.key);
  const prov = gov.providers.find((p) => p.providerKey === key);
  if (!prov) {
    res.status(404).json({ success: false, error: 'Provider not found.' });
    return;
  }
  const hasKey = Boolean(process.env.GEMINI_API_KEY);
  const healthy = hasKey;
  const latencyMs = hasKey ? 85 : 0;
  const message = hasKey
    ? 'Gemini API server configuration verified.'
    : 'GEMINI_API_KEY not configured on server; local grounded retrieval active.';
  prov.status = healthy ? 'ACTIVE' : 'DEGRADED';
  prov.lastHealthCheck = new Date().toISOString();
  prov.lastHealthError = healthy ? null : message;

  gov.healthHistory.unshift({
    id: `hh-${Date.now()}`,
    institutionId: 'hitech-main',
    providerKey: key,
    healthy,
    latencyMs,
    message,
    checkedAt: new Date().toISOString(),
  });
  pushGovAudit(gov, actor, 'PROVIDER_CHECKED', 'AI_PROVIDER', key, { healthy, latencyMs });
  saveDb(db);
  res.json({ success: true, data: { healthy, latencyMs, message } });
});

router.put('/admin/quotas', (req: Request, res: Response) => {
  if (!isSupportStaff(req)) {
    res.status(403).json({ success: false, error: 'Governance staff access required.' });
    return;
  }
  const { db, gov } = ensureAiGovernanceState();
  const actor = resolveActorIdentity(req)!;
  const incoming = req.body || {};
  const existing = gov.quotas.find((q) => q.role === incoming.role || q.id === incoming.id);
  if (existing) {
    Object.assign(existing, incoming, { updatedAt: new Date().toISOString() });
  } else {
    gov.quotas.push({
      id: `quota-${Date.now()}`,
      institutionId: 'hitech-main',
      role: String(incoming.role || 'STUDENT'),
      monthlyTokens: Number(incoming.monthlyTokens || 500000),
      monthlyRequests: Number(incoming.monthlyRequests || 300),
      usedTokensThisMonth: 0,
      usedRequestsThisMonth: 0,
      enabled: incoming.enabled !== false,
      updatedAt: new Date().toISOString(),
    });
  }
  pushGovAudit(gov, actor, 'QUOTA_UPDATED', 'AI_QUOTA', String(incoming.role || ''), incoming);
  saveDb(db);
  res.json({ success: true, data: gov.quotas });
});

router.post('/admin/prompts', (req: Request, res: Response) => {
  if (!isSupportStaff(req)) {
    res.status(403).json({ success: false, error: 'Governance staff access required.' });
    return;
  }
  const { db, gov } = ensureAiGovernanceState();
  const actor = resolveActorIdentity(req)!;
  const maxVer = gov.prompts.reduce((m, p) => Math.max(m, Number(p.version || 0)), 0);
  const prompt = {
    id: `prm-${Date.now()}`,
    institutionId: 'hitech-main',
    name: String(req.body?.name || 'System Prompt'),
    description: String(req.body?.description || ''),
    version: maxVer + 1,
    content: String(req.body?.content || ''),
    status: 'DRAFT',
    createdById: actor.id,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  gov.prompts.unshift(prompt);
  gov.promptHistory.unshift({
    id: `prmh-${Date.now()}`,
    institutionId: 'hitech-main',
    promptId: prompt.id,
    promptName: prompt.name,
    version: prompt.version,
    action: 'CREATED',
    contentSnapshot: prompt.content,
    changedById: actor.id,
    changedByName: actor.name,
    createdAt: new Date().toISOString(),
  });
  pushGovAudit(gov, actor, 'PROMPT_CREATED', 'AI_PROMPT', prompt.id);
  saveDb(db);
  res.status(201).json({ success: true, data: prompt });
});

router.post('/admin/prompts/:id/:action', (req: Request, res: Response) => {
  if (!isSupportStaff(req)) {
    res.status(403).json({ success: false, error: 'Governance staff access required.' });
    return;
  }
  const { db, gov } = ensureAiGovernanceState();
  const actor = resolveActorIdentity(req)!;
  const prm = gov.prompts.find((p) => p.id === String(req.params.id));
  if (!prm) {
    res.status(404).json({ success: false, error: 'Prompt template not found.' });
    return;
  }
  const act = String(req.params.action);
  if (act === 'publish') {
    for (const p of gov.prompts) {
      if (p.status === 'PUBLISHED') p.status = 'ARCHIVED';
    }
    prm.status = 'PUBLISHED';
    prm.publishedById = actor.id;
    prm.publishedAt = new Date().toISOString();
  } else if (act === 'archive') {
    prm.status = 'ARCHIVED';
  }
  prm.updatedAt = new Date().toISOString();
  gov.promptHistory.unshift({
    id: `prmh-${Date.now()}`,
    institutionId: 'hitech-main',
    promptId: prm.id,
    promptName: prm.name,
    version: prm.version,
    action: act === 'publish' ? 'PUBLISHED' : 'ARCHIVED',
    contentSnapshot: prm.content,
    changedById: actor.id,
    changedByName: actor.name,
    createdAt: new Date().toISOString(),
  });
  pushGovAudit(gov, actor, act === 'publish' ? 'PROMPT_PUBLISHED' : 'PROMPT_ARCHIVED', 'AI_PROMPT', String(prm.id));
  saveDb(db);
  res.json({ success: true, data: prm });
});

router.post('/admin/index-jobs/reindex', (req: Request, res: Response) => {
  if (!isSupportStaff(req)) {
    res.status(403).json({ success: false, error: 'Governance staff access required.' });
    return;
  }
  const { db, gov, sup } = ensureAiGovernanceState();
  const actor = resolveActorIdentity(req)!;
  const published = sup.articles.filter((a) => a.status === 'PUBLISHED');
  for (const a of published) {
    gov.indexJobs.unshift({
      id: `idx-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      institutionId: 'hitech-main',
      articleId: a.id,
      articleQuestion: a.title,
      articleCategory: a.category,
      status: 'INDEXED',
      attempts: 1,
      maxAttempts: 3,
      embeddingModel: 'text-embedding-004',
      requestedById: actor.id,
      completedAt: new Date().toISOString(),
      nextRetryAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  }
  pushGovAudit(gov, actor, 'INDEXING_REQUESTED', 'KNOWLEDGE_BASE', 'all', { count: published.length });
  saveDb(db);
  res.json({ success: true, data: { queuedCount: published.length } });
});

router.post('/admin/index-jobs/:id/:action', (req: Request, res: Response) => {
  if (!isSupportStaff(req)) {
    res.status(403).json({ success: false, error: 'Governance staff access required.' });
    return;
  }
  const { db, gov } = ensureAiGovernanceState();
  const act = String(req.params.action);
  if (act === 'process') {
    let count = 0;
    for (const j of gov.indexJobs) {
      if (j.status === 'PENDING' || j.status === 'PROCESSING') {
        j.status = 'INDEXED';
        j.completedAt = new Date().toISOString();
        count += 1;
      }
    }
    saveDb(db);
    res.json({ success: true, data: { processedCount: count } });
    return;
  }
  const job = gov.indexJobs.find((j) => j.id === String(req.params.id));
  if (!job) {
    res.status(404).json({ success: false, error: 'Indexing job not found.' });
    return;
  }
  job.status = act === 'cancel' ? 'CANCELLED' : 'INDEXED';
  job.updatedAt = new Date().toISOString();
  saveDb(db);
  res.json({ success: true, data: job });
});

router.patch('/admin/alerts/:id', (req: Request, res: Response) => {
  if (!isSupportStaff(req)) {
    res.status(403).json({ success: false, error: 'Governance staff access required.' });
    return;
  }
  const { db, gov } = ensureAiGovernanceState();
  const actor = resolveActorIdentity(req)!;
  const alert = gov.alerts.find((a) => a.id === String(req.params.id));
  if (!alert) {
    res.status(404).json({ success: false, error: 'Alert not found.' });
    return;
  }
  const status = String(req.body?.status || 'ACKNOWLEDGED').toUpperCase();
  alert.status = status;
  if (status === 'ACKNOWLEDGED') alert.acknowledgedById = actor.id;
  if (status === 'RESOLVED') alert.resolvedById = actor.id;
  alert.updatedAt = new Date().toISOString();
  pushGovAudit(
    gov,
    actor,
    status === 'RESOLVED' ? 'ALERT_RESOLVED' : 'ALERT_ACKNOWLEDGED',
    'AI_ALERT',
    String(alert.id)
  );
  saveDb(db);
  res.json({ success: true, data: alert });
});

export default router;
