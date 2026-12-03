import crypto from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import { getDb, saveDb } from '../../data/store.ts';
import { resolveActorIdentity } from '../../lib/accessScope.ts';
import { appendStaffAuditLog } from '../../lib/auditContract.ts';
import { requirePortalAuth } from '../../middleware/auth.ts';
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
    db.supportState = createSupportModuleSeed();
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

export default router;
