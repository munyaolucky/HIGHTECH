import crypto from 'node:crypto';
import { sql } from 'drizzle-orm';
import { db, isPostgresConfigured } from '../../../src/db/index.ts';
import { getDb, saveDb } from '../../data/store.ts';
import { isRecruitmentPgReady, isReferralsPgReady } from '../referrals/ensure-tables.ts';
import {
  LEAD_SOURCES,
  LEAD_STATUSES,
  type CampaignStatus,
  type FollowUpStatus,
  type LeadListFilters,
  type LeadPriority,
  type LeadSource,
  type LeadStatus,
  type RecruitmentCampaignRecord,
  type RecruitmentDashboardStats,
  type RecruitmentFollowUpRecord,
  type RecruitmentInteractionRecord,
  type RecruitmentLeadRecord,
  type RecruitmentStaffOption,
} from './recruitment.types.ts';
import { csvSafeCell, type ValidatedPublicLeadInput } from './recruitment.validation.ts';

function toIso(value: unknown): string {
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'string' && value.trim()) return value;
  return new Date().toISOString();
}

function toIsoOrNull(value: unknown): string | null {
  if (value == null || value === '') return null;
  if (value instanceof Date) return value.toISOString();
  return typeof value === 'string' ? value : null;
}

function makeLeadNumber(): string {
  return `ENQ-${new Date().getFullYear()}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

function pct(part: number, total: number): number {
  return total > 0 ? Math.round((part / total) * 1000) / 10 : 0;
}

function extractRows(result: unknown): Array<Record<string, unknown>> {
  if (Array.isArray(result)) return result as Array<Record<string, unknown>>;
  if (result && typeof result === 'object' && 'rows' in result && Array.isArray((result as { rows: unknown }).rows)) {
    return (result as { rows: Array<Record<string, unknown>> }).rows;
  }
  return [];
}

function mapPgLead(row: Record<string, unknown>): RecruitmentLeadRecord {
  return {
    id: String(row.id),
    leadNumber: String(row.lead_number),
    firstName: String(row.first_name),
    middleName: (row.middle_name as string | null) ?? null,
    lastName: String(row.last_name),
    email: (row.email as string | null) ?? null,
    phone: String(row.phone),
    alternativePhone: (row.alternative_phone as string | null) ?? null,
    county: (row.county as string | null) ?? null,
    town: (row.town as string | null) ?? null,
    preferredCourse: (row.preferred_course as string | null) ?? null,
    preferredIntake: (row.preferred_intake as string | null) ?? null,
    educationLevel: (row.education_level as string | null) ?? null,
    source: String(row.source || 'OTHER') as LeadSource,
    campaignId: (row.campaign_id as string | null) ?? null,
    campaignName: (row.campaign_name as string | null) ?? null,
    referralCode: (row.referral_code as string | null) ?? null,
    assignedTo: (row.assigned_to as string | null) ?? null,
    assignedOfficerName: (row.assigned_officer_name as string | null) ?? null,
    status: String(row.status || 'NEW') as LeadStatus,
    priority: String(row.priority || 'NORMAL') as LeadPriority,
    notes: (row.notes as string | null) ?? null,
    consentToContact: Boolean(row.consent_to_contact),
    consentRecordedAt: toIsoOrNull(row.consent_recorded_at),
    convertedApplicationId: (row.converted_application_id as string | null) ?? null,
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
  };
}

function mapPgCampaign(row: Record<string, unknown>): RecruitmentCampaignRecord {
  return {
    id: String(row.id),
    name: String(row.name),
    campaignCode: String(row.campaign_code),
    description: (row.description as string | null) ?? null,
    source: String(row.source || 'OTHER') as LeadSource,
    medium: (row.medium as string | null) ?? null,
    startDate: (row.start_date as string | null) ?? null,
    endDate: (row.end_date as string | null) ?? null,
    status: String(row.status || 'DRAFT') as CampaignStatus,
    createdBy: (row.created_by as string | null) ?? null,
    createdAt: toIso(row.created_at),
    updatedAt: toIso(row.updated_at),
    leadCount: Number(row.lead_count ?? 0),
    admittedCount: Number(row.admitted_count ?? 0),
    enrolledCount: Number(row.enrolled_count ?? 0),
  };
}

function ensureStoreArrays() {
  const store = getDb();
  if (!Array.isArray(store.recruitmentCampaigns)) store.recruitmentCampaigns = [];
  if (!Array.isArray(store.recruitmentLeads)) store.recruitmentLeads = [];
  if (!Array.isArray(store.recruitmentInteractions)) store.recruitmentInteractions = [];
  if (!Array.isArray(store.recruitmentFollowUps)) store.recruitmentFollowUps = [];
  if (!Array.isArray(store.recruitmentAuditLogs)) store.recruitmentAuditLogs = [];
  return store;
}

export async function listStaffOptions(): Promise<RecruitmentStaffOption[]> {
  if (isPostgresConfigured()) {
    try {
      const res = await db.execute(sql`
        SELECT uid AS id, full_name, role
        FROM users
        WHERE UPPER(role) NOT IN ('STUDENT', 'PARENT', 'ALUMNI')
        ORDER BY full_name ASC
        LIMIT 100
      `);
      const rows = extractRows(res);
      if (rows.length > 0) {
        return rows.map((r) => ({ id: String(r.id), fullName: String(r.full_name || r.id), role: String(r.role || 'STAFF') }));
      }
    } catch {
      // Fall back to local store staff list
    }
  }
  return getDb().staffAccounts.filter((s) => s.status === 'ACTIVE').map((s) => ({ id: s.id, fullName: s.fullName, role: s.role }));
}

async function resolveOfficerName(officerId: string | null): Promise<string | null> {
  if (!officerId) return null;
  return (await listStaffOptions()).find((o) => o.id === officerId)?.fullName ?? null;
}

async function isValidStaffId(officerId: string): Promise<boolean> {
  if (isPostgresConfigured()) {
    try {
      const res = await db.execute(sql`
        SELECT uid FROM users WHERE uid = ${officerId} AND UPPER(role) NOT IN ('STUDENT', 'PARENT', 'ALUMNI') LIMIT 1
      `);
      if (extractRows(res).length > 0) return true;
    } catch {
      // Ignore and check local store
    }
  }
  return getDb().staffAccounts.some((s) => s.id === officerId && s.status === 'ACTIVE');
}

async function writeAudit(actorId: string | null, action: string, entityType: string, entityId: string | null, metadata?: Record<string, unknown>) {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  if (await isRecruitmentPgReady()) {
    await db.execute(sql`
      INSERT INTO recruitment_audit_logs (id, actor_id, action, entity_type, entity_id, metadata)
      VALUES (${id}, ${actorId}, ${action}, ${entityType}, ${entityId}, ${JSON.stringify(metadata ?? {})}::jsonb)
    `);
    return;
  }
  const store = ensureStoreArrays();
  store.recruitmentAuditLogs!.unshift({ id, actorId, action, entityType, entityId, metadata: metadata ?? null, createdAt: now });
  if (store.recruitmentAuditLogs!.length > 500) store.recruitmentAuditLogs = store.recruitmentAuditLogs!.slice(0, 500);
  saveDb(store);
}

export async function createPublicLead(input: ValidatedPublicLeadInput): Promise<{ leadNumber: string }> {
  const id = crypto.randomUUID();
  const leadNumber = makeLeadNumber();
  const now = new Date().toISOString();

  let validatedReferralCode: string | null = null;
  if (input.referralCode) {
    if (await isReferralsPgReady()) {
      const refRes = await db.execute(sql`SELECT code FROM student_referral_codes WHERE code = ${input.referralCode} AND active = TRUE LIMIT 1`);
      validatedReferralCode = extractRows(refRes)[0] ? input.referralCode : null;
    } else {
      const match = getDb().studentReferralCodes.find((r) => r.code === input.referralCode && r.active);
      validatedReferralCode = match ? match.code : null;
    }
  }

  let matchedCampaignId: string | null = null;
  if (input.campaignCode) {
    if (await isRecruitmentPgReady()) {
      const cRes = await db.execute(sql`SELECT id FROM recruitment_campaigns WHERE campaign_code = ${input.campaignCode} AND status = 'ACTIVE' LIMIT 1`);
      const row = extractRows(cRes)[0];
      matchedCampaignId = row ? String(row.id) : null;
    } else {
      const match = ensureStoreArrays().recruitmentCampaigns!.find((c) => c.campaignCode === input.campaignCode && c.status === 'ACTIVE');
      matchedCampaignId = match ? match.id : null;
    }
  }

  if (await isRecruitmentPgReady()) {
    await db.execute(sql`
      INSERT INTO recruitment_leads (
        id, lead_number, first_name, middle_name, last_name, email, phone,
        alternative_phone, county, town, preferred_course, preferred_intake,
        education_level, source, campaign_id, referral_code, status, priority,
        notes, consent_to_contact, consent_recorded_at
      ) VALUES (
        ${id}, ${leadNumber}, ${input.firstName}, ${input.middleName}, ${input.lastName},
        ${input.email}, ${input.phone}, ${input.alternativePhone}, ${input.county},
        ${input.town}, ${input.preferredCourse}, ${input.preferredIntake},
        ${input.educationLevel}, ${input.source}, ${matchedCampaignId},
        ${validatedReferralCode}, 'NEW', 'NORMAL', ${input.notes}, TRUE, NOW()
      )
    `);
  } else {
    const store = ensureStoreArrays();
    store.recruitmentLeads!.unshift({
      id,
      leadNumber,
      firstName: input.firstName,
      middleName: input.middleName,
      lastName: input.lastName,
      email: input.email,
      phone: input.phone,
      alternativePhone: input.alternativePhone,
      county: input.county,
      town: input.town,
      preferredCourse: input.preferredCourse,
      preferredIntake: input.preferredIntake,
      educationLevel: input.educationLevel,
      source: input.source,
      campaignId: matchedCampaignId,
      referralCode: validatedReferralCode,
      assignedTo: null,
      status: 'NEW',
      priority: 'NORMAL',
      notes: input.notes,
      consentToContact: true,
      consentRecordedAt: now,
      convertedApplicationId: null,
      createdAt: now,
      updatedAt: now,
    });
    saveDb(store);
  }

  await writeAudit(null, 'LEAD_CREATED_PUBLIC', 'LEAD', id, {
    leadNumber,
    source: input.source,
    hasReferral: Boolean(validatedReferralCode),
    hasCampaign: Boolean(matchedCampaignId),
  });

  return { leadNumber };
}

export async function listLeads(filters: LeadListFilters) {
  const page = Math.max(1, Math.floor(filters.page ?? 1));
  const limit = Math.min(100, Math.max(1, Math.floor(filters.limit ?? 25)));
  const offset = (page - 1) * limit;
  const search = (filters.search ?? '').trim().toLowerCase();

  if (await isRecruitmentPgReady()) {
    const res = await db.execute(sql`
      SELECT l.*, c.name AS campaign_name, u.full_name AS assigned_officer_name
      FROM recruitment_leads l
      LEFT JOIN recruitment_campaigns c ON c.id = l.campaign_id
      LEFT JOIN users u ON u.uid = l.assigned_to
      WHERE (${filters.status ?? null}::text IS NULL OR l.status = ${filters.status ?? null})
        AND (${filters.source ?? null}::text IS NULL OR l.source = ${filters.source ?? null})
        AND (${filters.assignedTo ?? null}::text IS NULL OR l.assigned_to = ${filters.assignedTo ?? null})
        AND (${filters.campaignId ?? null}::text IS NULL OR l.campaign_id = ${filters.campaignId ?? null})
      ORDER BY l.created_at DESC
    `);
    let rows = extractRows(res).map(mapPgLead);
    if (search) {
      rows = rows.filter((l) => `${l.leadNumber} ${l.firstName} ${l.lastName} ${l.phone} ${l.email ?? ''} ${l.preferredCourse ?? ''} ${l.referralCode ?? ''}`.toLowerCase().includes(search));
    }
    return { leads: rows.slice(offset, offset + limit), total: rows.length, page, limit, totalPages: Math.max(1, Math.ceil(rows.length / limit)) };
  }

  const store = ensureStoreArrays();
  const officers = await listStaffOptions();
  const officerMap = new Map(officers.map((o) => [o.id, o.fullName]));
  const campaignMap = new Map(store.recruitmentCampaigns!.map((c) => [c.id, c.name]));

  let rows = store.recruitmentLeads!.map((l) => ({
    ...l,
    campaignName: l.campaignId ? campaignMap.get(l.campaignId) ?? null : null,
    assignedOfficerName: l.assignedTo ? officerMap.get(l.assignedTo) ?? null : null,
  }));
  if (filters.status) rows = rows.filter((l) => l.status === filters.status);
  if (filters.source) rows = rows.filter((l) => l.source === filters.source);
  if (filters.assignedTo) rows = rows.filter((l) => l.assignedTo === filters.assignedTo);
  if (filters.campaignId) rows = rows.filter((l) => l.campaignId === filters.campaignId);
  if (search) {
    rows = rows.filter((l) => `${l.leadNumber} ${l.firstName} ${l.lastName} ${l.phone} ${l.email ?? ''} ${l.preferredCourse ?? ''} ${l.referralCode ?? ''}`.toLowerCase().includes(search));
  }
  return { leads: rows.slice(offset, offset + limit), total: rows.length, page, limit, totalPages: Math.max(1, Math.ceil(rows.length / limit)) };
}

export async function getLeadDetails(leadId: string) {
  if (await isRecruitmentPgReady()) {
    const leadRes = await db.execute(sql`
      SELECT l.*, c.name AS campaign_name, u.full_name AS assigned_officer_name
      FROM recruitment_leads l
      LEFT JOIN recruitment_campaigns c ON c.id = l.campaign_id
      LEFT JOIN users u ON u.uid = l.assigned_to
      WHERE l.id = ${leadId} LIMIT 1
    `);
    const leadRow = extractRows(leadRes)[0];
    if (!leadRow) return null;
    const [intRes, fuRes] = await Promise.all([
      db.execute(sql`SELECT i.*, u.full_name AS performed_by_name FROM recruitment_interactions i LEFT JOIN users u ON u.uid = i.performed_by WHERE i.lead_id = ${leadId} ORDER BY i.interaction_at DESC`),
      db.execute(sql`SELECT f.*, u.full_name AS assigned_officer_name FROM recruitment_followups f LEFT JOIN users u ON u.uid = f.assigned_to WHERE f.lead_id = ${leadId} ORDER BY f.due_at ASC`),
    ]);
    return {
      lead: mapPgLead(leadRow),
      interactions: extractRows(intRes).map((r): RecruitmentInteractionRecord => ({
        id: String(r.id), leadId: String(r.lead_id),
        interactionType: String(r.interaction_type) as RecruitmentInteractionRecord['interactionType'],
        direction: String(r.direction) as RecruitmentInteractionRecord['direction'],
        subject: (r.subject as string | null) ?? null,
        description: (r.description as string | null) ?? null,
        outcome: (r.outcome as string | null) ?? null,
        performedBy: String(r.performed_by),
        performedByName: (r.performed_by_name as string | null) ?? null,
        interactionAt: toIso(r.interaction_at),
        createdAt: toIso(r.created_at),
      })),
      followUps: extractRows(fuRes).map((r): RecruitmentFollowUpRecord => ({
        id: String(r.id), leadId: String(r.lead_id), assignedTo: String(r.assigned_to),
        assignedOfficerName: (r.assigned_officer_name as string | null) ?? null,
        dueAt: toIso(r.due_at), title: String(r.title), description: (r.description as string | null) ?? null,
        status: String(r.status) as FollowUpStatus, completedAt: toIsoOrNull(r.completed_at),
        createdBy: String(r.created_by), createdAt: toIso(r.created_at), updatedAt: toIso(r.updated_at),
      })),
    };
  }

  const store = ensureStoreArrays();
  const lead = store.recruitmentLeads!.find((l) => l.id === leadId);
  if (!lead) return null;
  const officers = await listStaffOptions();
  const officerMap = new Map(officers.map((o) => [o.id, o.fullName]));
  return {
    lead: { ...lead, assignedOfficerName: lead.assignedTo ? officerMap.get(lead.assignedTo) ?? null : null },
    interactions: store.recruitmentInteractions!.filter((i) => i.leadId === leadId).map((i) => ({ ...i, performedByName: officerMap.get(i.performedBy) ?? null })),
    followUps: store.recruitmentFollowUps!.filter((f) => f.leadId === leadId).map((f) => ({ ...f, assignedOfficerName: officerMap.get(f.assignedTo) ?? null })),
  };
}

export async function updateLeadStatus(leadId: string, status: LeadStatus, actorId: string, note?: string | null) {
  if (await isRecruitmentPgReady()) {
    const res = await db.execute(sql`UPDATE recruitment_leads SET status = ${status}, updated_at = NOW() WHERE id = ${leadId} RETURNING *`);
    const row = extractRows(res)[0];
    if (!row) return null;
    await writeAudit(actorId, 'LEAD_STATUS_UPDATED', 'LEAD', leadId, { status, note: note ?? null });
    return mapPgLead(row);
  }
  const store = ensureStoreArrays();
  const lead = store.recruitmentLeads!.find((l) => l.id === leadId);
  if (!lead) return null;
  lead.status = status;
  lead.updatedAt = new Date().toISOString();
  saveDb(store);
  await writeAudit(actorId, 'LEAD_STATUS_UPDATED', 'LEAD', leadId, { status, note: note ?? null });
  return lead;
}

export async function assignLeadOfficer(leadId: string, assignedTo: string | null, actorId: string) {
  if (assignedTo && !(await isValidStaffId(assignedTo))) {
    return { ok: false as const, statusCode: 400, error: 'Selected officer is not an active staff member.' };
  }
  if (await isRecruitmentPgReady()) {
    const res = await db.execute(sql`UPDATE recruitment_leads SET assigned_to = ${assignedTo}, updated_at = NOW() WHERE id = ${leadId} RETURNING *`);
    const row = extractRows(res)[0];
    if (!row) return { ok: false as const, statusCode: 404, error: 'Lead not found.' };
    await writeAudit(actorId, 'LEAD_ASSIGNED', 'LEAD', leadId, { assignedTo });
    const lead = mapPgLead(row);
    lead.assignedOfficerName = await resolveOfficerName(assignedTo);
    return { ok: true as const, lead };
  }
  const store = ensureStoreArrays();
  const lead = store.recruitmentLeads!.find((l) => l.id === leadId);
  if (!lead) return { ok: false as const, statusCode: 404, error: 'Lead not found.' };
  lead.assignedTo = assignedTo;
  lead.updatedAt = new Date().toISOString();
  saveDb(store);
  await writeAudit(actorId, 'LEAD_ASSIGNED', 'LEAD', leadId, { assignedTo });
  return { ok: true as const, lead: { ...lead, assignedOfficerName: await resolveOfficerName(assignedTo) } };
}

export async function addLeadInteraction(leadId: string, input: Omit<RecruitmentInteractionRecord, 'id' | 'leadId' | 'performedBy' | 'interactionAt' | 'createdAt'>, actorId: string) {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  if (await isRecruitmentPgReady()) {
    const check = await db.execute(sql`SELECT id FROM recruitment_leads WHERE id = ${leadId} LIMIT 1`);
    if (!extractRows(check)[0]) return null;
    await db.execute(sql`
      INSERT INTO recruitment_interactions (id, lead_id, interaction_type, direction, subject, description, outcome, performed_by)
      VALUES (${id}, ${leadId}, ${input.interactionType}, ${input.direction}, ${input.subject}, ${input.description}, ${input.outcome}, ${actorId})
    `);
    await db.execute(sql`UPDATE recruitment_leads SET updated_at = NOW() WHERE id = ${leadId}`);
    await writeAudit(actorId, 'LEAD_INTERACTION_LOGGED', 'LEAD', leadId, { interactionType: input.interactionType });
    return { id, leadId, ...input, performedBy: actorId, interactionAt: now, createdAt: now };
  }
  const store = ensureStoreArrays();
  const lead = store.recruitmentLeads!.find((l) => l.id === leadId);
  if (!lead) return null;
  const record: RecruitmentInteractionRecord = { id, leadId, ...input, performedBy: actorId, interactionAt: now, createdAt: now };
  store.recruitmentInteractions!.unshift(record);
  lead.updatedAt = now;
  saveDb(store);
  await writeAudit(actorId, 'LEAD_INTERACTION_LOGGED', 'LEAD', leadId, { interactionType: input.interactionType });
  return record;
}

export async function listFollowUps(options: { actorId: string; isAdmin: boolean; status?: FollowUpStatus }) {
  if (await isRecruitmentPgReady()) {
    const res = await db.execute(sql`
      SELECT f.*, l.lead_number, (l.first_name || ' ' || l.last_name) AS lead_name, l.phone AS lead_phone, u.full_name AS assigned_officer_name
      FROM recruitment_followups f
      JOIN recruitment_leads l ON l.id = f.lead_id
      LEFT JOIN users u ON u.uid = f.assigned_to
      WHERE (${options.isAdmin}::boolean = TRUE OR f.assigned_to = ${options.actorId})
        AND (${options.status ?? null}::text IS NULL OR f.status = ${options.status ?? null})
      ORDER BY CASE WHEN f.status = 'PENDING' THEN 0 ELSE 1 END, f.due_at ASC
      LIMIT 200
    `);
    return extractRows(res).map((r): RecruitmentFollowUpRecord => ({
      id: String(r.id), leadId: String(r.lead_id),
      leadNumber: (r.lead_number as string | null) ?? null,
      leadName: (r.lead_name as string | null) ?? null,
      leadPhone: (r.lead_phone as string | null) ?? null,
      assignedTo: String(r.assigned_to),
      assignedOfficerName: (r.assigned_officer_name as string | null) ?? null,
      dueAt: toIso(r.due_at), title: String(r.title), description: (r.description as string | null) ?? null,
      status: String(r.status) as FollowUpStatus, completedAt: toIsoOrNull(r.completed_at),
      createdBy: String(r.created_by), createdAt: toIso(r.created_at), updatedAt: toIso(r.updated_at),
    }));
  }
  const store = ensureStoreArrays();
  const leadMap = new Map(store.recruitmentLeads!.map((l) => [l.id, l]));
  const officerMap = new Map((await listStaffOptions()).map((o) => [o.id, o.fullName]));
  return store.recruitmentFollowUps!
    .filter((f) => (options.isAdmin ? true : f.assignedTo === options.actorId))
    .filter((f) => (options.status ? f.status === options.status : true))
    .map((f) => {
      const lead = leadMap.get(f.leadId);
      return {
        ...f,
        leadNumber: lead?.leadNumber ?? null,
        leadName: lead ? `${lead.firstName} ${lead.lastName}` : null,
        leadPhone: lead?.phone ?? null,
        assignedOfficerName: officerMap.get(f.assignedTo) ?? null,
      };
    })
    .sort((a, b) => (a.status === 'PENDING' && b.status !== 'PENDING' ? -1 : a.status !== 'PENDING' && b.status === 'PENDING' ? 1 : a.dueAt.localeCompare(b.dueAt)));
}

export async function createFollowUp(input: { leadId: string; assignedTo: string | null; dueAt: string; title: string; description: string | null }, actorId: string) {
  const assignee = input.assignedTo || actorId;
  if (input.assignedTo && !(await isValidStaffId(input.assignedTo))) {
    return { ok: false as const, statusCode: 400, error: 'Selected assignee is not an active staff member.' };
  }
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  if (await isRecruitmentPgReady()) {
    const check = await db.execute(sql`SELECT id FROM recruitment_leads WHERE id = ${input.leadId} LIMIT 1`);
    if (!extractRows(check)[0]) return { ok: false as const, statusCode: 404, error: 'Lead not found.' };
    await db.execute(sql`
      INSERT INTO recruitment_followups (id, lead_id, assigned_to, due_at, title, description, status, created_by)
      VALUES (${id}, ${input.leadId}, ${assignee}, ${input.dueAt}::timestamptz, ${input.title}, ${input.description}, 'PENDING', ${actorId})
    `);
    await writeAudit(actorId, 'FOLLOWUP_CREATED', 'FOLLOWUP', id, { leadId: input.leadId, assignee });
    return { ok: true as const, followUp: { id, leadId: input.leadId, assignedTo: assignee, assignedOfficerName: await resolveOfficerName(assignee), dueAt: input.dueAt, title: input.title, description: input.description, status: 'PENDING' as const, completedAt: null, createdBy: actorId, createdAt: now, updatedAt: now } };
  }
  const store = ensureStoreArrays();
  if (!store.recruitmentLeads!.some((l) => l.id === input.leadId)) return { ok: false as const, statusCode: 404, error: 'Lead not found.' };
  const followUp: RecruitmentFollowUpRecord = { id, leadId: input.leadId, assignedTo: assignee, assignedOfficerName: await resolveOfficerName(assignee), dueAt: input.dueAt, title: input.title, description: input.description, status: 'PENDING', completedAt: null, createdBy: actorId, createdAt: now, updatedAt: now };
  store.recruitmentFollowUps!.unshift(followUp);
  saveDb(store);
  await writeAudit(actorId, 'FOLLOWUP_CREATED', 'FOLLOWUP', id, { leadId: input.leadId, assignee });
  return { ok: true as const, followUp };
}

export async function completeFollowUp(followUpId: string, actorId: string, isAdmin: boolean) {
  const now = new Date().toISOString();
  if (await isRecruitmentPgReady()) {
    const existing = extractRows(await db.execute(sql`SELECT * FROM recruitment_followups WHERE id = ${followUpId} LIMIT 1`))[0];
    if (!existing) return { ok: false as const, statusCode: 404, error: 'Follow-up not found.' };
    if (!isAdmin && String(existing.assigned_to) !== actorId) return { ok: false as const, statusCode: 403, error: 'You can only complete follow-ups assigned to you.' };
    const r = extractRows(await db.execute(sql`UPDATE recruitment_followups SET status = 'COMPLETED', completed_at = NOW(), updated_at = NOW() WHERE id = ${followUpId} RETURNING *`))[0];
    await writeAudit(actorId, 'FOLLOWUP_COMPLETED', 'FOLLOWUP', followUpId);
    return { ok: true as const, followUp: { id: String(r.id), leadId: String(r.lead_id), assignedTo: String(r.assigned_to), dueAt: toIso(r.due_at), title: String(r.title), description: (r.description as string | null) ?? null, status: 'COMPLETED' as const, completedAt: toIsoOrNull(r.completed_at), createdBy: String(r.created_by), createdAt: toIso(r.created_at), updatedAt: toIso(r.updated_at) } };
  }
  const store = ensureStoreArrays();
  const item = store.recruitmentFollowUps!.find((f) => f.id === followUpId);
  if (!item) return { ok: false as const, statusCode: 404, error: 'Follow-up not found.' };
  if (!isAdmin && item.assignedTo !== actorId) return { ok: false as const, statusCode: 403, error: 'You can only complete follow-ups assigned to you.' };
  item.status = 'COMPLETED';
  item.completedAt = now;
  item.updatedAt = now;
  saveDb(store);
  await writeAudit(actorId, 'FOLLOWUP_COMPLETED', 'FOLLOWUP', followUpId);
  return { ok: true as const, followUp: item };
}

export async function listCampaigns(): Promise<RecruitmentCampaignRecord[]> {
  if (await isRecruitmentPgReady()) {
    const res = await db.execute(sql`
      SELECT c.*, COUNT(l.id)::int AS lead_count,
        COUNT(l.id) FILTER (WHERE l.status = 'ADMITTED')::int AS admitted_count,
        COUNT(l.id) FILTER (WHERE l.status = 'ENROLLED')::int AS enrolled_count
      FROM recruitment_campaigns c
      LEFT JOIN recruitment_leads l ON l.campaign_id = c.id
      GROUP BY c.id ORDER BY c.created_at DESC
    `);
    return extractRows(res).map(mapPgCampaign);
  }
  const store = ensureStoreArrays();
  return store.recruitmentCampaigns!.map((c) => {
    const leads = store.recruitmentLeads!.filter((l) => l.campaignId === c.id);
    return { ...c, leadCount: leads.length, admittedCount: leads.filter((l) => l.status === 'ADMITTED').length, enrolledCount: leads.filter((l) => l.status === 'ENROLLED').length };
  });
}

export async function createCampaign(input: { name: string; campaignCode: string; description: string | null; source: LeadSource; medium: string | null; startDate: string | null; endDate: string | null; status: CampaignStatus }, actorId: string) {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  if (await isRecruitmentPgReady()) {
    const dup = extractRows(await db.execute(sql`SELECT id FROM recruitment_campaigns WHERE campaign_code = ${input.campaignCode} LIMIT 1`))[0];
    if (dup) return { ok: false as const, statusCode: 409, error: 'A campaign with this code already exists.' };
    await db.execute(sql`
      INSERT INTO recruitment_campaigns (id, name, campaign_code, description, source, medium, start_date, end_date, status, created_by)
      VALUES (${id}, ${input.name}, ${input.campaignCode}, ${input.description}, ${input.source}, ${input.medium}, ${input.startDate}, ${input.endDate}, ${input.status}, ${actorId})
    `);
    await writeAudit(actorId, 'CAMPAIGN_CREATED', 'CAMPAIGN', id, { campaignCode: input.campaignCode });
    return { ok: true as const, campaign: { id, ...input, createdBy: actorId, createdAt: now, updatedAt: now, leadCount: 0, admittedCount: 0, enrolledCount: 0 } };
  }
  const store = ensureStoreArrays();
  if (store.recruitmentCampaigns!.some((c) => c.campaignCode === input.campaignCode)) return { ok: false as const, statusCode: 409, error: 'A campaign with this code already exists.' };
  const campaign: RecruitmentCampaignRecord = { id, ...input, createdBy: actorId, createdAt: now, updatedAt: now, leadCount: 0, admittedCount: 0, enrolledCount: 0 };
  store.recruitmentCampaigns!.unshift(campaign);
  saveDb(store);
  await writeAudit(actorId, 'CAMPAIGN_CREATED', 'CAMPAIGN', id, { campaignCode: input.campaignCode });
  return { ok: true as const, campaign };
}

export async function updateCampaignStatus(campaignId: string, status: CampaignStatus, actorId: string) {
  if (await isRecruitmentPgReady()) {
    const row = extractRows(await db.execute(sql`UPDATE recruitment_campaigns SET status = ${status}, updated_at = NOW() WHERE id = ${campaignId} RETURNING *`))[0];
    if (!row) return null;
    await writeAudit(actorId, 'CAMPAIGN_STATUS_UPDATED', 'CAMPAIGN', campaignId, { status });
    return mapPgCampaign(row);
  }
  const store = ensureStoreArrays();
  const campaign = store.recruitmentCampaigns!.find((c) => c.id === campaignId);
  if (!campaign) return null;
  campaign.status = status;
  campaign.updatedAt = new Date().toISOString();
  saveDb(store);
  await writeAudit(actorId, 'CAMPAIGN_STATUS_UPDATED', 'CAMPAIGN', campaignId, { status });
  return campaign;
}

export async function getDashboardStats(actorId: string, isAdmin: boolean): Promise<RecruitmentDashboardStats> {
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);
  const nowMs = Date.now();
  const [followUps, officers] = await Promise.all([listFollowUps({ actorId, isAdmin }), listStaffOptions()]);
  let allLeads: RecruitmentLeadRecord[];
  if (await isRecruitmentPgReady()) {
    allLeads = extractRows(await db.execute(sql`SELECT * FROM recruitment_leads`)).map(mapPgLead);
  } else {
    allLeads = ensureStoreArrays().recruitmentLeads!;
  }
  const totalLeads = allLeads.length;
  const appliedCount = allLeads.filter((l) => l.status === 'APPLIED' || l.status === 'ADMITTED' || l.status === 'ENROLLED').length;
  const admittedCount = allLeads.filter((l) => l.status === 'ADMITTED' || l.status === 'ENROLLED').length;
  const enrolledCount = allLeads.filter((l) => l.status === 'ENROLLED').length;
  return {
    totalLeads,
    newThisMonth: allLeads.filter((l) => new Date(l.createdAt).getTime() >= monthStart.getTime()).length,
    unassigned: allLeads.filter((l) => !l.assignedTo && l.status !== 'LOST' && l.status !== 'NOT_INTERESTED').length,
    pendingFollowUps: followUps.filter((f) => f.status === 'PENDING').length,
    overdueFollowUps: followUps.filter((f) => f.status === 'PENDING' && new Date(f.dueAt).getTime() < nowMs).length,
    appliedCount,
    admittedCount,
    enrolledCount,
    conversionRates: {
      enquiryToApplicationPct: pct(appliedCount, totalLeads),
      enquiryToAdmissionPct: pct(admittedCount, totalLeads),
      enquiryToEnrolmentPct: pct(enrolledCount, totalLeads),
    },
    byStatus: LEAD_STATUSES.map((status) => ({ status, count: allLeads.filter((l) => l.status === status).length })),
    bySource: LEAD_SOURCES.map((source) => ({ source, count: allLeads.filter((l) => l.source === source).length })).filter((e) => e.count > 0),
    officers,
  };
}

export async function exportLeadsCsv(filters: LeadListFilters): Promise<string> {
  let rows: RecruitmentLeadRecord[];
  if (await isRecruitmentPgReady()) {
    rows = extractRows(await db.execute(sql`
      SELECT l.*, c.name AS campaign_name, u.full_name AS assigned_officer_name
      FROM recruitment_leads l
      LEFT JOIN recruitment_campaigns c ON c.id = l.campaign_id
      LEFT JOIN users u ON u.uid = l.assigned_to
      WHERE (${filters.status ?? null}::text IS NULL OR l.status = ${filters.status ?? null})
        AND (${filters.source ?? null}::text IS NULL OR l.source = ${filters.source ?? null})
      ORDER BY l.created_at DESC
    `)).map(mapPgLead);
  } else {
    rows = ensureStoreArrays().recruitmentLeads!;
    if (filters.status) rows = rows.filter((l) => l.status === filters.status);
    if (filters.source) rows = rows.filter((l) => l.source === filters.source);
  }
  const header = ['Lead Number', 'First Name', 'Last Name', 'Phone', 'Email', 'County', 'Preferred Course', 'Preferred Intake', 'Source', 'Referral Code', 'Campaign', 'Status', 'Assigned Officer', 'Consent', 'Created At'].join(',');
  const lines = rows.map((l) =>
    [l.leadNumber, l.firstName, l.lastName, l.phone, l.email ?? '', l.county ?? '', l.preferredCourse ?? '', l.preferredIntake ?? '', l.source, l.referralCode ?? '', l.campaignName ?? '', l.status, l.assignedOfficerName ?? '', l.consentToContact ? 'YES' : 'NO', l.createdAt]
      .map(csvSafeCell)
      .join(',')
  );
  return [header, ...lines].join('\r\n');
}
