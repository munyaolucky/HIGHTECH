import crypto from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import { getDb, saveDb } from '../../data/store.ts';
import { resolveActorIdentity } from '../../lib/accessScope.ts';
import { appendStaffAuditLog } from '../../lib/auditContract.ts';
import { buildCsvDocument } from '../../lib/csv.ts';
import { requireAuth } from '../../middleware/auth.ts';
import { cleanOperationalSliceIfNoDemo } from '../../lib/productionDataPolicy.ts';
import {
  createOperationsEntriesSeed,
  type StaffOperationalEntryRecord,
} from './operationalDomains.state.ts';

const router = Router();
router.use(requireAuth);

type OpsCategory = StaffOperationalEntryRecord['category'];

const CATEGORY_ROLE_ALLOWLIST: Record<OpsCategory, string[]> = {
  PROCUREMENT_ORDER: [
    'PROCUREMENT_OFFICER',
    'FINANCE_MANAGER',
    'FINANCE_OFFICER',
    'PRINCIPAL',
    'DEPUTY_PRINCIPAL',
    'ADMIN',
  ],
  STORES_STOCK: [
    'STORES_OFFICER',
    'PROCUREMENT_OFFICER',
    'PRINCIPAL',
    'DEPUTY_PRINCIPAL',
    'ADMIN',
  ],
  TRANSPORT_TRIP: [
    'TRANSPORT_OFFICER',
    'PRINCIPAL',
    'DEPUTY_PRINCIPAL',
    'ADMIN',
  ],
  SECURITY_INCIDENT: [
    'SECURITY_OFFICER',
    'STUDENT_AFFAIRS',
    'HOSTEL_OFFICER',
    'PRINCIPAL',
    'DEPUTY_PRINCIPAL',
    'ADMIN',
  ],
  RECEPTION_VISITOR: [
    'RECEPTIONIST',
    'SECURITY_OFFICER',
    'ADMISSIONS_OFFICER',
    'PRINCIPAL',
    'DEPUTY_PRINCIPAL',
    'ADMIN',
  ],
  ICT_LAB_CHECK: [
    'ICT_TECHNICIAN',
    'IT_SUPPORT',
    'HOD',
    'PRINCIPAL',
    'DEPUTY_PRINCIPAL',
    'ADMIN',
  ],
  IT_ASSET: [
    'ICT_TECHNICIAN',
    'IT_SUPPORT',
    'PRINCIPAL',
    'DEPUTY_PRINCIPAL',
    'ADMIN',
  ],
  ADMIN_WORKFLOW: [
    'REGISTRAR',
    'OFFICE_ADMINISTRATOR',
    'HR_OFFICER',
    'ACADEMIC_DEAN',
    'PRINCIPAL',
    'DEPUTY_PRINCIPAL',
    'ADMIN',
  ],
};

function getOperationsEntries(): StaffOperationalEntryRecord[] {
  const db = getDb();
  if (!db.operationsEntries) {
    db.operationsEntries = cleanOperationalSliceIfNoDemo('operationsEntries', createOperationsEntriesSeed());
    saveDb(db);
  }
  return db.operationsEntries;
}

function canAccessCategory(role: string, category: OpsCategory): boolean {
  const allowed = CATEGORY_ROLE_ALLOWLIST[category];
  if (!allowed) return false;
  return allowed.includes(role);
}

router.get('/entries', (req: Request, res: Response) => {
  const role = req.staffUser!.role;
  const categoryParam = req.query.category
    ? (String(req.query.category).toUpperCase() as OpsCategory)
    : undefined;

  if (categoryParam && !canAccessCategory(role, categoryParam)) {
    res.status(403).json({
      success: false,
      error: `Role ${role} is not authorized to view ${categoryParam} operational records.`,
    });
    return;
  }

  const all = getOperationsEntries();
  const visible = all.filter((entry) => {
    if (!canAccessCategory(role, entry.category)) return false;
    if (categoryParam && entry.category !== categoryParam) return false;
    return true;
  });

  res.json({ success: true, data: { entries: visible } });
});

router.post('/entries', (req: Request, res: Response) => {
  const actor = resolveActorIdentity(req)!;
  const category = String(req.body?.category ?? '').toUpperCase() as OpsCategory;

  if (!CATEGORY_ROLE_ALLOWLIST[category]) {
    res.status(400).json({ success: false, error: 'Unsupported operational entry category.' });
    return;
  }
  if (!canAccessCategory(actor.role, category)) {
    res.status(403).json({
      success: false,
      error: `Domain separation enforcement: ${actor.role} cannot create ${category} records.`,
    });
    return;
  }

  const title = String(req.body?.title ?? '').trim();
  const detail = String(req.body?.detail ?? '').trim();
  const campus = String(req.body?.campus ?? actor.campus ?? 'Nairobi Main Campus').trim();
  if (!title || !detail) {
    res.status(400).json({ success: false, error: 'Title and detail are required.' });
    return;
  }

  const db = getDb();
  const entries = getOperationsEntries();
  const prefix = category.split('_')[0];
  const record: StaffOperationalEntryRecord = {
    id: `sop-${crypto.randomUUID().slice(0, 6)}`,
    category,
    reference: `HCA/${prefix}/2026/${String(entries.length + 100)}`,
    title,
    detail,
    campus,
    status: 'OPEN',
    createdBy: `${actor.name} (${actor.role})`,
    createdById: actor.id,
    createdByRole: actor.role,
    createdAt: new Date().toISOString(),
  };

  entries.unshift(record);
  appendStaffAuditLog(db, {
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: `OPS_${category}_CREATED`,
    description: `Created ${record.reference} (${title}).`,
  });
  saveDb(db);
  res.status(201).json({ success: true, data: record });
});

router.patch('/entries/:id/status', (req: Request, res: Response) => {
  const actor = resolveActorIdentity(req)!;
  const db = getDb();
  const entries = getOperationsEntries();
  const entry = entries.find((e) => e.id === String(req.params.id));

  if (!entry) {
    res.status(404).json({ success: false, error: 'Operational entry not found.' });
    return;
  }
  if (!canAccessCategory(actor.role, entry.category)) {
    res.status(403).json({
      success: false,
      error: `Domain separation enforcement: ${actor.role} cannot modify ${entry.category} records.`,
    });
    return;
  }

  const nextStatus = String(req.body?.status ?? '').toUpperCase() as StaffOperationalEntryRecord['status'];
  if (!['OPEN', 'IN_PROGRESS', 'APPROVED', 'COMPLETED', 'REJECTED'].includes(nextStatus)) {
    res.status(400).json({ success: false, error: 'Invalid operational entry status.' });
    return;
  }

  entry.status = nextStatus;
  entry.updatedAt = new Date().toISOString();
  entry.reviewedByName = actor.name;

  appendStaffAuditLog(db, {
    actorId: actor.id,
    actorName: actor.name,
    actorRole: actor.role,
    action: `OPS_${entry.category}_${nextStatus}`,
    description: `Updated ${entry.reference} status to ${nextStatus}.`,
  });
  saveDb(db);
  res.json({ success: true, data: entry });
});

router.get('/export', (req: Request, res: Response) => {
  const role = req.staffUser!.role;
  const entries = getOperationsEntries().filter((e) => canAccessCategory(role, e.category));
  const csv = buildCsvDocument(
    ['Reference', 'Category', 'Title', 'Detail', 'Campus', 'Status', 'Created By', 'Created At'],
    entries.map((e) => [
      e.reference,
      e.category,
      e.title,
      e.detail,
      e.campus,
      e.status,
      e.createdBy,
      e.createdAt,
    ])
  );
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="hitech-operations-register.csv"');
  res.send(csv);
});

export default router;
