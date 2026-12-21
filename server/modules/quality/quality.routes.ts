import crypto from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import { getDb, saveDb } from '../../data/store.ts';
import { resolveActorIdentity } from '../../lib/accessScope.ts';
import { appendStaffAuditLog } from '../../lib/auditContract.ts';
import { buildCsvDocument } from '../../lib/csv.ts';
import { requirePortalAuth } from '../../middleware/auth.ts';
import { cleanOperationalSliceIfNoDemo } from '../../lib/productionDataPolicy.ts';
import {
  BROAD_DOC_POLICY_ALLOWED_CATEGORIES,
  createQualityModuleSeed,
  isBroadDocPolicy,
  PUBLIC_DOC_POLICY_ALLOWED_CATEGORIES,
  type QualityModuleState,
} from '../operations/operationalDomains.state.ts';
import type {
  DocumentAccessPolicy,
  DocumentCategory,
  InstitutionalDocument,
  QualityEvidence,
} from '../../../src/types/campusOps.ts';

const router = Router();
router.use(requirePortalAuth);

function getQualityState(): QualityModuleState {
  const db = getDb();
  if (!db.qualityState) {
    db.qualityState = cleanOperationalSliceIfNoDemo('qualityState', createQualityModuleSeed());
    saveDb(db);
  }
  return db.qualityState;
}

const QA_ROLES = new Set([
  'QUALITY_ASSURANCE',
  'PRINCIPAL',
  'DEPUTY_PRINCIPAL',
  'ACADEMIC_DEAN',
  'REGISTRAR',
  'ADMIN',
]);

function isQaStaff(req: Request): boolean {
  return Boolean(req.staffUser && QA_ROLES.has(req.staffUser.role));
}

function canReadDocument(doc: InstitutionalDocument, req: Request): boolean {
  const actor = resolveActorIdentity(req)!;
  const email = (actor.email ?? '').toLowerCase();
  const isAdminOrPrincipal = ['ADMIN', 'PRINCIPAL', 'DEPUTY_PRINCIPAL'].includes(
    req.staffUser?.role ?? ''
  );

  if (doc.ownerUserId === actor.id || doc.uploaderUserId === actor.id) return true;
  if (
    email &&
    doc.grants.some(
      (g) =>
        g.granteeEmail.toLowerCase() === email &&
        (!g.expiresAt || g.expiresAt >= new Date().toISOString())
    )
  ) {
    return true;
  }

  if (doc.accessPolicy === 'OWNER_ONLY') {
    return false;
  }
  if (doc.accessPolicy === 'STAFF_ONLY') {
    return Boolean(req.staffUser) || isAdminOrPrincipal;
  }
  return doc.status === 'APPROVED' || Boolean(req.staffUser);
}

router.get('/state', (req: Request, res: Response) => {
  const state = getQualityState();
  const qa = isQaStaff(req);
  res.json({
    success: true,
    data: {
      documents: state.documents.filter((d) => canReadDocument(d, req)),
      frameworks: qa || Boolean(req.staffUser) ? state.frameworks : state.frameworks.filter((f) => f.status === 'APPROVED'),
      reviews: qa || Boolean(req.staffUser) ? state.reviews : [],
      evidence: qa || Boolean(req.staffUser) ? state.evidence : [],
      findings: qa || Boolean(req.staffUser) ? state.findings : [],
    },
  });
});

router.post('/documents', (req: Request, res: Response) => {
  const db = getDb();
  const state = getQualityState();
  const actor = resolveActorIdentity(req)!;

  const title = String(req.body?.title ?? '').trim();
  const category = String(req.body?.category ?? 'other') as DocumentCategory;
  const accessPolicy = String(req.body?.accessPolicy ?? 'OWNER_ONLY') as DocumentAccessPolicy;
  const fileName = String(req.body?.fileName ?? 'document.pdf').trim();

  if (!title) {
    res.status(400).json({ success: false, error: 'Document title is required.' });
    return;
  }

  if (
    accessPolicy === 'PUBLIC' &&
    !PUBLIC_DOC_POLICY_ALLOWED_CATEGORIES.includes(category)
  ) {
    res.status(403).json({
      success: false,
      error: `Category "${category}" is strictly prohibited from PUBLIC access policy.`,
    });
    return;
  }
  if (
    isBroadDocPolicy(accessPolicy) &&
    !BROAD_DOC_POLICY_ALLOWED_CATEGORIES.includes(category)
  ) {
    res.status(403).json({
      success: false,
      error: `Category "${category}" cannot use broad ${accessPolicy} policy; must default to OWNER_ONLY with explicit time-bound grants.`,
    });
    return;
  }

  const doc: InstitutionalDocument = {
    id: `doc-${crypto.randomUUID().slice(0, 6)}`,
    reference: `DOC-2026-${String(state.documents.length + 30).padStart(3, '0')}`,
    title,
    category,
    branch: String(req.body?.branch ?? actor.campus ?? 'Nairobi Main Campus'),
    fileName,
    mimeType: String(req.body?.mimeType ?? 'application/pdf'),
    fileSizeKb: Math.max(1, Number(req.body?.fileSizeKb ?? 250)),
    version: 1,
    accessPolicy,
    status: 'PENDING_REVIEW',
    ownerUserId: actor.id,
    ownerName: actor.name,
    uploaderUserId: actor.id,
    grants: [],
    createdAt: new Date().toISOString(),
  };
  state.documents.unshift(doc);
  appendStaffAuditLog(db, {
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: 'QA_DOCUMENT_UPLOADED',
    description: `Uploaded document ${doc.reference} (${doc.accessPolicy}, ${doc.category}).`,
  });
  saveDb(db);
  res.status(201).json({ success: true, data: doc });
});

router.post('/documents/:id/review', (req: Request, res: Response) => {
  if (!isQaStaff(req)) {
    res.status(403).json({ success: false, error: 'Quality Assurance or Principal permission required.' });
    return;
  }
  const db = getDb();
  const state = getQualityState();
  const doc = state.documents.find((d) => d.id === String(req.params.id));
  if (!doc) {
    res.status(404).json({ success: false, error: 'Document not found.' });
    return;
  }
  const actor = resolveActorIdentity(req)!;
  if (doc.ownerUserId === actor.id || doc.uploaderUserId === actor.id) {
    res.status(403).json({
      success: false,
      error: 'Maker-checker violation: document owner or uploader cannot approve their own document.',
    });
    return;
  }
  const decision = String(req.body?.status ?? 'APPROVED').toUpperCase();
  if (
    ['REJECTED', 'CHANGES_REQUESTED'].includes(decision) &&
    !String(req.body?.note ?? '').trim()
  ) {
    res.status(400).json({ success: false, error: 'Review note is required when requesting changes or rejecting.' });
    return;
  }
  doc.status = ['APPROVED', 'CHANGES_REQUESTED', 'REJECTED', 'RESTRICTED', 'ARCHIVED'].includes(decision)
    ? (decision as InstitutionalDocument['status'])
    : 'APPROVED';
  doc.reviewedByName = actor.name;
  doc.reviewNote = req.body?.note ? String(req.body.note) : undefined;
  saveDb(db);
  res.json({ success: true, data: doc });
});

router.post('/documents/:id/grants', (req: Request, res: Response) => {
  const db = getDb();
  const state = getQualityState();
  const doc = state.documents.find((d) => d.id === String(req.params.id));
  if (!doc) {
    res.status(404).json({ success: false, error: 'Document not found.' });
    return;
  }
  const actor = resolveActorIdentity(req)!;
  if (doc.ownerUserId !== actor.id && !isQaStaff(req)) {
    res.status(403).json({ success: false, error: 'Only the document owner or QA officer may grant access.' });
    return;
  }
  const granteeEmail = String(req.body?.granteeEmail ?? '').trim().toLowerCase();
  const expiresAt = String(req.body?.expiresAt ?? '').trim();
  if (!granteeEmail || !expiresAt) {
    res.status(400).json({ success: false, error: 'granteeEmail and explicit expiresAt timestamp are required.' });
    return;
  }
  const grant = {
    id: `grnt-${crypto.randomUUID().slice(0, 6)}`,
    granteeEmail,
    canDownload: Boolean(req.body?.canDownload ?? true),
    expiresAt,
  };
  doc.grants.push(grant);
  saveDb(db);
  res.status(201).json({ success: true, data: doc });
});

router.post('/evidence', (req: Request, res: Response) => {
  if (!isQaStaff(req)) {
    res.status(403).json({ success: false, error: 'Quality Assurance staff permission required.' });
    return;
  }
  const db = getDb();
  const state = getQualityState();
  const documentId = String(req.body?.documentId ?? '');
  const doc = state.documents.find((d) => d.id === documentId);
  if (!doc) {
    res.status(404).json({ success: false, error: 'Referenced document not found.' });
    return;
  }
  if (doc.status !== 'APPROVED') {
    res.status(409).json({
      success: false,
      error: `Document ${doc.reference} must be APPROVED before linking as accreditation evidence.`,
    });
    return;
  }
  if (doc.accessPolicy === 'OWNER_ONLY') {
    res.status(403).json({
      success: false,
      error: 'OWNER_ONLY confidential documents cannot be attached directly to shared accreditation evidence.',
    });
    return;
  }

  const actor = resolveActorIdentity(req)!;
  const ev: QualityEvidence = {
    id: `qev-${crypto.randomUUID().slice(0, 6)}`,
    reviewId: String(req.body?.reviewId ?? state.reviews[0]?.id ?? 'qrev-1'),
    standardCode: String(req.body?.standardCode ?? 'TVETA-S1'),
    documentId: doc.id,
    documentTitle: doc.title,
    summary: String(req.body?.summary ?? '').trim() || 'Linked approved institutional evidence.',
    submittedByUserId: actor.id,
    submittedByName: actor.name,
    status: 'PENDING',
  };
  state.evidence.unshift(ev);
  saveDb(db);
  res.status(201).json({ success: true, data: ev });
});

router.post('/evidence/:id/verify', (req: Request, res: Response) => {
  if (!isQaStaff(req)) {
    res.status(403).json({ success: false, error: 'Quality Assurance permission required.' });
    return;
  }
  const db = getDb();
  const state = getQualityState();
  const ev = state.evidence.find((e) => e.id === String(req.params.id));
  if (!ev) {
    res.status(404).json({ success: false, error: 'Evidence item not found.' });
    return;
  }
  const actor = resolveActorIdentity(req)!;
  if (ev.submittedByUserId === actor.id) {
    res.status(403).json({
      success: false,
      error: 'Maker-checker violation: evidence submitter cannot verify their own submission.',
    });
    return;
  }
  ev.status = req.body?.status === 'REJECTED' ? 'REJECTED' : 'VERIFIED';
  ev.verifiedByName = actor.name;
  ev.reviewNote = req.body?.note ? String(req.body.note) : undefined;
  saveDb(db);
  res.json({ success: true, data: ev });
});

router.post('/findings/:findingId/actions/:actionId/verify', (req: Request, res: Response) => {
  if (!isQaStaff(req)) {
    res.status(403).json({ success: false, error: 'Quality Assurance permission required.' });
    return;
  }
  const db = getDb();
  const state = getQualityState();
  const finding = state.findings.find((f) => f.id === String(req.params.findingId));
  if (!finding) {
    res.status(404).json({ success: false, error: 'Quality finding not found.' });
    return;
  }
  const action = finding.actions.find((a) => a.id === String(req.params.actionId));
  if (!action) {
    res.status(404).json({ success: false, error: 'Remediation action not found.' });
    return;
  }
  const actor = resolveActorIdentity(req)!;
  if (action.creatorUserId === actor.id) {
    res.status(403).json({
      success: false,
      error: 'Maker-checker violation: action creator cannot verify remediation completion.',
    });
    return;
  }
  action.status = 'VERIFIED';
  saveDb(db);
  res.json({ success: true, data: finding });
});

router.post('/findings/:id/close', (req: Request, res: Response) => {
  if (!isQaStaff(req)) {
    res.status(403).json({ success: false, error: 'Quality Assurance permission required.' });
    return;
  }
  const db = getDb();
  const state = getQualityState();
  const finding = state.findings.find((f) => f.id === String(req.params.id));
  if (!finding) {
    res.status(404).json({ success: false, error: 'Finding not found.' });
    return;
  }
  const closureNote = String(req.body?.closureNote ?? '').trim();
  if (!closureNote) {
    res.status(400).json({ success: false, error: 'closureNote is required to close a finding.' });
    return;
  }
  const unverifiedActions = finding.actions.filter(
    (a) => a.status !== 'VERIFIED' && a.status !== 'CANCELLED'
  );
  if (unverifiedActions.length > 0) {
    res.status(409).json({
      success: false,
      error: `Cannot close finding: ${unverifiedActions.length} remediation action(s) are not yet VERIFIED.`,
    });
    return;
  }
  finding.status = 'CLOSED';
  finding.closureNote = closureNote;
  saveDb(db);
  res.json({ success: true, data: finding });
});

router.post('/reviews/:id/close', (req: Request, res: Response) => {
  if (!isQaStaff(req)) {
    res.status(403).json({ success: false, error: 'Quality Assurance / Principal permission required.' });
    return;
  }
  const db = getDb();
  const state = getQualityState();
  const review = state.reviews.find((r) => r.id === String(req.params.id));
  if (!review) {
    res.status(404).json({ success: false, error: 'Audit review cycle not found.' });
    return;
  }
  const actor = resolveActorIdentity(req)!;
  if (review.creatorUserId === actor.id || review.leadUserId === actor.id) {
    res.status(403).json({
      success: false,
      error: 'Maker-checker violation: review creator or audit lead cannot approve-close the audit cycle.',
    });
    return;
  }
  const openFindings = state.findings.filter(
    (f) => f.reviewId === review.id && !['CLOSED', 'RISK_ACCEPTED'].includes(f.status)
  );
  if (openFindings.length > 0) {
    res.status(409).json({
      success: false,
      error: `Cannot close audit cycle while ${openFindings.length} finding(s) remain open.`,
    });
    return;
  }
  review.status = 'APPROVED_CLOSED';
  review.reviewedByName = actor.name;
  saveDb(db);
  res.json({ success: true, data: review });
});

router.get('/reports/export', (req: Request, res: Response) => {
  if (!isQaStaff(req) && !['FINANCE_MANAGER', 'FINANCE_OFFICER', 'ACCOUNTANT'].includes(req.staffUser?.role ?? '')) {
    res.status(403).json({ success: false, error: 'Executive reporting export requires QA, Finance, or Executive role.' });
    return;
  }

  const fromStr = String(req.query.from ?? '2026-01-01');
  const toStr = String(req.query.to ?? '2026-12-31');
  const fromMs = Date.parse(fromStr);
  const toMs = Date.parse(toStr);
  if (!Number.isFinite(fromMs) || !Number.isFinite(toMs) || fromMs > toMs) {
    res.status(400).json({ success: false, error: 'Invalid date range (from <= to required).' });
    return;
  }
  const daysSpan = Math.ceil((toMs - fromMs) / 86_400_000);
  if (daysSpan > 731) {
    res.status(400).json({ success: false, error: 'Export date window cannot exceed 731 days.' });
    return;
  }

  const db = getDb();
  const currencyFilter = String(req.query.currency ?? 'KES').toUpperCase();
  const rows: (string | number)[][] = [];

  if (currencyFilter === 'USD') {
    rows.push(['Certification & International Partnerships', 'USD', 0, 'Separated USD Group']);
  } else {
    const totalFeesKes = db.financePayments
      .filter((p) => p.status === 'CONFIRMED')
      .reduce((s, p) => s + p.amount, 0);
    rows.push(['Confirmed Tuition Collections', 'KES', totalFeesKes, `Window ${fromStr}..${toStr}`]);
    for (const p of db.financePayments.slice(0, 25)) {
      rows.push([
        `${p.studentRegNo} (${p.studentName})`,
        'KES',
        p.amount,
        `${p.method} · ${p.status} · ${p.referenceNumber}`,
      ]);
    }
  }

  const csv = buildCsvDocument(['Metric / Account', 'Currency', 'Amount', 'Notes'], rows);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="hitech-report-${currencyFilter.toLowerCase()}.csv"`);
  res.send(csv);
});

export default router;
