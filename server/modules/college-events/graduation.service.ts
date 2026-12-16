import crypto from 'node:crypto';
import { and, asc, desc, eq, inArray, ne } from 'drizzle-orm';
import { db, isPostgresConfigured } from '../../../src/db/index.ts';
import {
  celebrationAuditLogs,
  graduateEligibility,
  graduationClearances,
  graduationEvents,
  graduationProgrammeItems,
  graduationRegistrations,
} from '../../../src/db/schema.ts';
import {
  calculateCountdown,
  getCountdownStatus,
  parseCountdownTimestamp,
} from '../../../src/modules/college-events/countdown/countdown.engine.ts';
import { DEFAULT_COLLEGE_TIMEZONE } from '../../../src/modules/college-events/countdown/countdown.types.ts';
import {
  evaluateClearanceSummary,
  validateClearanceDecision,
} from '../../../src/modules/college-events/graduation/graduation.clearance.ts';
import {
  canStudentRegisterWithEligibility,
  evaluateGraduateEligibility,
} from '../../../src/modules/college-events/graduation/graduation.eligibility.ts';
import {
  buildClearanceNotification,
  buildEligibilityNotification,
  buildRegistrationNotification,
} from '../../../src/modules/college-events/graduation/graduation.notifications.ts';
import {
  CLEARANCE_DEPARTMENT_PERMISSION,
  GRADUATION_PERMISSIONS,
} from '../../../src/modules/college-events/graduation/graduation.permissions.ts';
import {
  canTransitionGraduationEvent,
  isRegistrationWindowOpen,
  validateGraduationRegistration,
} from '../../../src/modules/college-events/graduation/graduation.registration.ts';
import {
  REQUIRED_CLEARANCE_DEPARTMENTS,
  type GraduateEligibility,
  type GraduationClearance,
  type GraduationClearanceDepartment,
  type GraduationClearanceStatus,
  type GraduationDashboardSummary,
  type GraduationEvent,
  type GraduationProgrammeItem,
  type GraduationRegistration,
  type GraduationRegistrationStatus,
  type GraduationStatus,
} from '../../../src/modules/college-events/graduation/graduation.types.ts';
import { EventApiError } from './events.api.errors.ts';
import type { EventAuthenticatedUser } from './events.api.types.ts';
import { hasEventPermission } from './events.auth.adapter.ts';
import {
  assertValidUuid,
  dispatchPortalNotification,
  getPgErrorCode,
} from './portalNotificationBridge.ts';

const VALID_GRADUATION_STATUSES: readonly GraduationStatus[] = [
  'DRAFT',
  'PUBLISHED',
  'REGISTRATION_OPEN',
  'REGISTRATION_CLOSED',
  'IN_PROGRESS',
  'COMPLETED',
  'CANCELLED',
];

function mapEvent(
  row: typeof graduationEvents.$inferSelect,
  programmeItems?: GraduationProgrammeItem[]
): GraduationEvent {
  return {
    id: row.id,
    title: row.title,
    academicYear: row.academicYear,
    description: row.description,
    ceremonyDate: row.ceremonyDate.toISOString(),
    registrationOpeningDate: row.registrationOpeningDate
      ? row.registrationOpeningDate.toISOString()
      : null,
    registrationClosingDate: row.registrationClosingDate
      ? row.registrationClosingDate.toISOString()
      : null,
    venue: row.venue,
    status: row.status as GraduationStatus,
    registrationEnabled: row.registrationEnabled,
    maximumGuests: row.maximumGuests,
    graduateListPublished: row.graduateListPublished,
    publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
    createdBy: row.createdBy,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    ...(programmeItems ? { programmeItems } : {}),
  };
}

function mapProgramme(row: typeof graduationProgrammeItems.$inferSelect): GraduationProgrammeItem {
  return {
    id: row.id,
    graduationEventId: row.graduationEventId,
    sortOrder: row.sortOrder,
    timeLabel: row.timeLabel,
    title: row.title,
    speakerOrLead: row.speakerOrLead,
    itemType: row.itemType,
    notes: row.notes,
    createdAt: row.createdAt.toISOString(),
  };
}

function mapEligibility(row: typeof graduateEligibility.$inferSelect): GraduateEligibility {
  return {
    id: row.id,
    graduationEventId: row.graduationEventId,
    studentId: row.studentId,
    studentName: row.studentName,
    programmeId: row.programmeId,
    programmeName: row.programmeName,
    status: row.status,
    completedUnits: row.completedUnits,
    requiredUnits: row.requiredUnits,
    outstandingUnits: row.outstandingUnits,
    outstandingAssessments: row.outstandingAssessments,
    outstandingExaminations: row.outstandingExaminations,
    finalResultsApproved: row.finalResultsApproved,
    programmeCompletionConfirmed: row.programmeCompletionConfirmed,
    awardClassification: row.awardClassification,
    reasons: Array.isArray(row.reasons) ? row.reasons : [],
    reviewNotes: row.reviewNotes,
    approvedBy: row.approvedBy,
    approvedAt: row.approvedAt ? row.approvedAt.toISOString() : null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function mapClearance(row: typeof graduationClearances.$inferSelect): GraduationClearance {
  return {
    id: row.id,
    registrationId: row.registrationId,
    department: row.department as GraduationClearanceDepartment,
    status: row.status as GraduationClearanceStatus,
    reviewedBy: row.reviewedBy,
    reviewedAt: row.reviewedAt ? row.reviewedAt.toISOString() : null,
    remarks: row.remarks,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function mapRegistration(
  row: typeof graduationRegistrations.$inferSelect,
  clearances?: GraduationClearance[]
): GraduationRegistration {
  return {
    id: row.id,
    graduationEventId: row.graduationEventId,
    studentId: row.studentId,
    studentName: row.studentName,
    status: row.status as GraduationRegistrationStatus,
    attendanceConfirmed: row.attendanceConfirmed,
    guestCount: row.guestCount,
    gownSize: row.gownSize,
    seatNumber: row.seatNumber,
    submittedAt: row.submittedAt.toISOString(),
    reviewedBy: row.reviewedBy,
    reviewedAt: row.reviewedAt ? row.reviewedAt.toISOString() : null,
    remarks: row.remarks,
    ...(clearances ? { clearances } : {}),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

async function recordAudit(
  executor: Pick<typeof db, 'insert'>,
  params: {
    actorUid: string;
    eventId: string;
    action: string;
    resourceType: string;
    resourceId: string;
    beforeState?: unknown;
    afterState?: unknown;
  }
): Promise<void> {
  const row = {
    id: `grad-aud-${crypto.randomUUID()}`,
    actorUid: params.actorUid,
    eventId: params.eventId,
    action: params.action,
    resourceType: params.resourceType,
    resourceId: params.resourceId,
    beforeState: params.beforeState ?? null,
    afterState: params.afterState ?? null,
  };
  try {
    await executor.insert(celebrationAuditLogs).values(row);
  } catch (err) {
    if (getPgErrorCode(err) === '23503' && row.actorUid) {
      try {
        await db.insert(celebrationAuditLogs).values({
          ...row,
          id: `grad-aud-${crypto.randomUUID()}`,
          actorUid: null,
        });
        return;
      } catch (retryErr) {
        console.warn(
          'Non-blocking graduation audit retry skipped:',
          retryErr instanceof Error ? retryErr.message : retryErr
        );
        return;
      }
    }
    console.warn('Non-blocking graduation audit insert skipped:', err instanceof Error ? err.message : err);
  }
}

export const graduationService = {
  async getPublicActiveGraduation(): Promise<GraduationEvent | null> {
    if (!isPostgresConfigured()) return null;
    const rows = await db
      .select()
      .from(graduationEvents)
      .where(and(ne(graduationEvents.status, 'DRAFT'), ne(graduationEvents.status, 'CANCELLED')))
      .orderBy(desc(graduationEvents.ceremonyDate))
      .limit(10);

    if (rows.length === 0) return null;
    const now = Date.now();
    // Prefer nearest upcoming/in-progress event; otherwise latest published
    const upcoming = rows
      .filter((r) => r.status === 'IN_PROGRESS' || r.ceremonyDate.getTime() >= now - 6 * 3600_000)
      .sort((a, b) => a.ceremonyDate.getTime() - b.ceremonyDate.getTime());
    const chosen = upcoming[0] ?? rows[0];

    const items = await db
      .select()
      .from(graduationProgrammeItems)
      .where(eq(graduationProgrammeItems.graduationEventId, chosen.id))
      .orderBy(asc(graduationProgrammeItems.sortOrder), asc(graduationProgrammeItems.createdAt));

    return mapEvent(chosen, items.map(mapProgramme));
  },

  async getPublicGraduationCountdown() {
    const event = await this.getPublicActiveGraduation();
    if (!event) {
      return {
        event: null,
        countdown: null,
        status: null,
        timezone: DEFAULT_COLLEGE_TIMEZONE,
      };
    }
    const now = new Date();
    const countdown = calculateCountdown(event.ceremonyDate, now);
    const status =
      event.status === 'IN_PROGRESS'
        ? 'LIVE'
        : event.status === 'COMPLETED'
        ? 'COMPLETED'
        : getCountdownStatus(event.ceremonyDate, now);

    return {
      event,
      countdown,
      status,
      targetDate: event.ceremonyDate,
      timezone: DEFAULT_COLLEGE_TIMEZONE,
      registrationWindow: isRegistrationWindowOpen(event, now),
    };
  },

  async listAllEvents(): Promise<GraduationEvent[]> {
    if (!isPostgresConfigured()) return [];
    const rows = await db
      .select()
      .from(graduationEvents)
      .orderBy(desc(graduationEvents.ceremonyDate), desc(graduationEvents.createdAt))
      .limit(50);

    const ids = rows.map((r) => r.id);
    const programmeRows =
      ids.length > 0
        ? await db
            .select()
            .from(graduationProgrammeItems)
            .where(inArray(graduationProgrammeItems.graduationEventId, ids))
            .orderBy(asc(graduationProgrammeItems.sortOrder))
        : [];

    const byEvent = new Map<string, GraduationProgrammeItem[]>();
    for (const item of programmeRows) {
      const list = byEvent.get(item.graduationEventId) ?? [];
      list.push(mapProgramme(item));
      byEvent.set(item.graduationEventId, list);
    }

    return rows.map((r) => mapEvent(r, byEvent.get(r.id) ?? []));
  },

  async getEventById(eventId: string): Promise<GraduationEvent> {
    const validId = assertValidUuid(eventId, 'graduation event ID');
    const [row] = await db
      .select()
      .from(graduationEvents)
      .where(eq(graduationEvents.id, validId))
      .limit(1);
    if (!row) {
      throw new EventApiError(404, 'GRADUATION_EVENT_NOT_FOUND', 'Graduation event not found.');
    }
    const items = await db
      .select()
      .from(graduationProgrammeItems)
      .where(eq(graduationProgrammeItems.graduationEventId, row.id))
      .orderBy(asc(graduationProgrammeItems.sortOrder));
    return mapEvent(row, items.map(mapProgramme));
  },

  async createEvent(
    raw: Record<string, unknown>,
    actor: EventAuthenticatedUser
  ): Promise<GraduationEvent> {
    const title = String(raw.title ?? '').trim();
    const academicYear = String(raw.academicYear ?? '').trim();
    const venue = String(raw.venue ?? '').trim();
    if (title.length < 3 || title.length > 200) {
      throw new EventApiError(400, 'INVALID_TITLE', 'Graduation title must be between 3 and 200 characters.');
    }
    if (!academicYear || academicYear.length > 30) {
      throw new EventApiError(400, 'INVALID_ACADEMIC_YEAR', 'Academic year is required (e.g. 2026/2027).');
    }
    if (venue.length < 2 || venue.length > 300) {
      throw new EventApiError(400, 'INVALID_VENUE', 'Ceremony venue is required.');
    }
    const ceremonyMs = parseCountdownTimestamp(String(raw.ceremonyDate ?? ''));
    if (!Number.isFinite(ceremonyMs)) {
      throw new EventApiError(400, 'INVALID_CEREMONY_DATE', 'A valid ceremony date/time is required.');
    }

    let regOpen: Date | null = null;
    if (raw.registrationOpeningDate) {
      const ms = parseCountdownTimestamp(String(raw.registrationOpeningDate));
      if (!Number.isFinite(ms)) {
        throw new EventApiError(400, 'INVALID_REG_OPEN', 'Invalid registration opening date.');
      }
      regOpen = new Date(ms);
    }
    let regClose: Date | null = null;
    if (raw.registrationClosingDate) {
      const ms = parseCountdownTimestamp(String(raw.registrationClosingDate));
      if (!Number.isFinite(ms)) {
        throw new EventApiError(400, 'INVALID_REG_CLOSE', 'Invalid registration closing date.');
      }
      regClose = new Date(ms);
    }
    if (regOpen && regClose && regClose.getTime() < regOpen.getTime()) {
      throw new EventApiError(400, 'INVALID_REG_WINDOW', 'Registration closing date must be after opening date.');
    }

    const requestedStatus = String(raw.status ?? 'DRAFT').trim().toUpperCase() as GraduationStatus;
    if (!VALID_GRADUATION_STATUSES.includes(requestedStatus)) {
      throw new EventApiError(400, 'INVALID_STATUS', 'Invalid graduation event status.');
    }
    if (
      requestedStatus !== 'DRAFT' &&
      !hasEventPermission(actor, GRADUATION_PERMISSIONS.PUBLISH_EVENTS)
    ) {
      throw new EventApiError(
        403,
        'PERMISSION_DENIED',
        'You do not have permission to publish graduation events directly.'
      );
    }

    const maxGuests = Math.min(20, Math.max(0, Math.floor(Number(raw.maximumGuests ?? 2) || 2)));
    const regEnabled = requestedStatus === 'REGISTRATION_OPEN' ? true : Boolean(raw.registrationEnabled);

    const [created] = await db
      .insert(graduationEvents)
      .values({
        title,
        academicYear,
        description: raw.description ? String(raw.description).trim().slice(0, 3000) : null,
        ceremonyDate: new Date(ceremonyMs),
        registrationOpeningDate: regOpen,
        registrationClosingDate: regClose,
        venue,
        status: requestedStatus,
        registrationEnabled: regEnabled,
        maximumGuests: maxGuests,
        graduateListPublished: false,
        publishedAt: requestedStatus !== 'DRAFT' ? new Date() : null,
        createdBy: actor.uid,
      })
      .returning();

    await recordAudit(db, {
      actorUid: actor.uid,
      eventId: created.id,
      action: 'GRADUATION_EVENT_CREATED',
      resourceType: 'GRADUATION_EVENT',
      resourceId: created.id,
      afterState: { title: created.title, status: created.status, ceremonyDate: created.ceremonyDate },
    });

    return mapEvent(created, []);
  },

  async updateEvent(
    eventId: string,
    raw: Record<string, unknown>,
    actor: EventAuthenticatedUser
  ): Promise<GraduationEvent> {
    const validId = assertValidUuid(eventId, 'graduation event ID');
    const [existing] = await db
      .select()
      .from(graduationEvents)
      .where(eq(graduationEvents.id, validId))
      .limit(1);
    if (!existing) {
      throw new EventApiError(404, 'GRADUATION_EVENT_NOT_FOUND', 'Graduation event not found.');
    }

    const patch: Partial<typeof graduationEvents.$inferInsert> = {
      updatedAt: new Date(),
    };

    if (raw.title !== undefined) {
      const t = String(raw.title).trim();
      if (t.length < 3 || t.length > 200) {
        throw new EventApiError(400, 'INVALID_TITLE', 'Title must be between 3 and 200 characters.');
      }
      patch.title = t;
    }
    if (raw.academicYear !== undefined) {
      const ay = String(raw.academicYear).trim();
      if (!ay || ay.length > 30) {
        throw new EventApiError(400, 'INVALID_ACADEMIC_YEAR', 'Invalid academic year.');
      }
      patch.academicYear = ay;
    }
    if (raw.description !== undefined) {
      patch.description = raw.description ? String(raw.description).trim().slice(0, 3000) : null;
    }
    if (raw.venue !== undefined) {
      const v = String(raw.venue).trim();
      if (v.length < 2 || v.length > 300) {
        throw new EventApiError(400, 'INVALID_VENUE', 'Invalid venue.');
      }
      patch.venue = v;
    }
    if (raw.ceremonyDate !== undefined) {
      const ms = parseCountdownTimestamp(String(raw.ceremonyDate));
      if (!Number.isFinite(ms)) {
        throw new EventApiError(400, 'INVALID_CEREMONY_DATE', 'Invalid ceremony date.');
      }
      patch.ceremonyDate = new Date(ms);
    }
    if (raw.registrationOpeningDate !== undefined) {
      patch.registrationOpeningDate = raw.registrationOpeningDate
        ? new Date(parseCountdownTimestamp(String(raw.registrationOpeningDate)))
        : null;
    }
    if (raw.registrationClosingDate !== undefined) {
      patch.registrationClosingDate = raw.registrationClosingDate
        ? new Date(parseCountdownTimestamp(String(raw.registrationClosingDate)))
        : null;
    }
    if (raw.maximumGuests !== undefined) {
      patch.maximumGuests = Math.min(20, Math.max(0, Math.floor(Number(raw.maximumGuests) || 2)));
    }
    if (typeof raw.registrationEnabled === 'boolean') {
      patch.registrationEnabled = raw.registrationEnabled;
    }
    if (typeof raw.graduateListPublished === 'boolean') {
      if (!hasEventPermission(actor, GRADUATION_PERMISSIONS.PUBLISH_LIST)) {
        throw new EventApiError(403, 'PERMISSION_DENIED', 'You cannot publish the official graduate list.');
      }
      patch.graduateListPublished = raw.graduateListPublished;
    }
    if (raw.status !== undefined) {
      const nextStatus = String(raw.status).trim().toUpperCase() as GraduationStatus;
      if (!VALID_GRADUATION_STATUSES.includes(nextStatus)) {
        throw new EventApiError(400, 'INVALID_STATUS', 'Invalid graduation status.');
      }
      if (!canTransitionGraduationEvent(existing.status as GraduationStatus, nextStatus)) {
        throw new EventApiError(
          409,
          'INVALID_STATUS_TRANSITION',
          `Cannot transition graduation event from ${existing.status} to ${nextStatus}.`
        );
      }
      if (
        nextStatus !== 'DRAFT' &&
        !hasEventPermission(actor, GRADUATION_PERMISSIONS.PUBLISH_EVENTS)
      ) {
        throw new EventApiError(403, 'PERMISSION_DENIED', 'Publishing permission required for status changes.');
      }
      patch.status = nextStatus;
      if (nextStatus === 'PUBLISHED' || nextStatus === 'REGISTRATION_OPEN') {
        patch.publishedAt = existing.publishedAt ?? new Date();
      }
      if (nextStatus === 'REGISTRATION_OPEN') {
        patch.registrationEnabled = true;
      } else if (nextStatus === 'REGISTRATION_CLOSED' || nextStatus === 'COMPLETED' || nextStatus === 'CANCELLED') {
        patch.registrationEnabled = false;
      }
    }

    const [updated] = await db
      .update(graduationEvents)
      .set(patch)
      .where(eq(graduationEvents.id, validId))
      .returning();

    await recordAudit(db, {
      actorUid: actor.uid,
      eventId: updated.id,
      action: 'GRADUATION_EVENT_UPDATED',
      resourceType: 'GRADUATION_EVENT',
      resourceId: updated.id,
      beforeState: { status: existing.status, registrationEnabled: existing.registrationEnabled },
      afterState: { status: updated.status, registrationEnabled: updated.registrationEnabled },
    });

    const items = await db
      .select()
      .from(graduationProgrammeItems)
      .where(eq(graduationProgrammeItems.graduationEventId, updated.id))
      .orderBy(asc(graduationProgrammeItems.sortOrder));

    return mapEvent(updated, items.map(mapProgramme));
  },

  async addProgrammeItem(
    eventId: string,
    raw: Record<string, unknown>
  ): Promise<GraduationProgrammeItem> {
    const validId = assertValidUuid(eventId, 'graduation event ID');
    await this.getEventById(validId);

    const timeLabel = String(raw.timeLabel ?? '').trim();
    const title = String(raw.title ?? '').trim();
    if (!timeLabel || timeLabel.length > 40) {
      throw new EventApiError(400, 'INVALID_TIME_LABEL', 'Time label is required (e.g. 09:00 AM).');
    }
    if (title.length < 2 || title.length > 200) {
      throw new EventApiError(400, 'INVALID_TITLE', 'Programme item title is required.');
    }
    const itemType = String(raw.itemType ?? 'CEREMONY').trim().toUpperCase();
    const sortOrder = Math.max(1, Math.min(200, Math.floor(Number(raw.sortOrder ?? 1) || 1)));

    const [created] = await db
      .insert(graduationProgrammeItems)
      .values({
        graduationEventId: validId,
        sortOrder,
        timeLabel,
        title,
        speakerOrLead: raw.speakerOrLead ? String(raw.speakerOrLead).trim().slice(0, 160) : null,
        itemType: ['CEREMONY', 'AWARD', 'ANNOUNCEMENT'].includes(itemType) ? itemType : 'CEREMONY',
        notes: raw.notes ? String(raw.notes).trim().slice(0, 1000) : null,
      })
      .returning();

    return mapProgramme(created);
  },

  async deleteProgrammeItem(eventId: string, itemId: string): Promise<void> {
    const validEventId = assertValidUuid(eventId, 'graduation event ID');
    const validItemId = assertValidUuid(itemId, 'programme item ID');
    const [deleted] = await db
      .delete(graduationProgrammeItems)
      .where(
        and(
          eq(graduationProgrammeItems.id, validItemId),
          eq(graduationProgrammeItems.graduationEventId, validEventId)
        )
      )
      .returning({ id: graduationProgrammeItems.id });
    if (!deleted) {
      throw new EventApiError(404, 'PROGRAMME_ITEM_NOT_FOUND', 'Programme item not found.');
    }
  },

  async listEligibility(eventId: string): Promise<GraduateEligibility[]> {
    const validId = assertValidUuid(eventId, 'graduation event ID');
    const rows = await db
      .select()
      .from(graduateEligibility)
      .where(eq(graduateEligibility.graduationEventId, validId))
      .orderBy(desc(graduateEligibility.updatedAt));
    return rows.map(mapEligibility);
  },

  async evaluateAndUpsertEligibility(
    eventId: string,
    raw: Record<string, unknown>,
    actor: EventAuthenticatedUser
  ): Promise<GraduateEligibility> {
    const validEventId = assertValidUuid(eventId, 'graduation event ID');
    const event = await this.getEventById(validEventId);

    const studentId = String(raw.studentId ?? '').trim();
    const programmeId = String(raw.programmeId ?? '').trim();
    if (!studentId || studentId.length > 100) {
      throw new EventApiError(400, 'INVALID_STUDENT_ID', 'Student ID is required.');
    }
    if (!programmeId || programmeId.length > 100) {
      throw new EventApiError(400, 'INVALID_PROGRAMME_ID', 'Programme ID is required.');
    }

    const completedUnits = Math.max(0, Math.floor(Number(raw.completedUnits ?? 0) || 0));
    const requiredUnits = Math.max(0, Math.floor(Number(raw.requiredUnits ?? 0) || 0));
    const outstandingAssessments = Math.max(0, Math.floor(Number(raw.outstandingAssessments ?? 0) || 0));
    const outstandingExaminations = Math.max(0, Math.floor(Number(raw.outstandingExaminations ?? 0) || 0));
    const finalResultsApproved = Boolean(raw.finalResultsApproved);
    const programmeCompletionConfirmed = Boolean(raw.programmeCompletionConfirmed);
    const disciplinaryHold = Boolean(raw.disciplinaryHold);

    const evaluation = evaluateGraduateEligibility({
      completedUnits,
      requiredUnits,
      outstandingUnits:
        raw.outstandingUnits !== undefined ? Number(raw.outstandingUnits) : undefined,
      outstandingAssessments,
      outstandingExaminations,
      finalResultsApproved,
      programmeCompletionConfirmed,
      disciplinaryHold,
    });

    const [upserted] = await db
      .insert(graduateEligibility)
      .values({
        graduationEventId: validEventId,
        studentId,
        studentName: raw.studentName ? String(raw.studentName).trim().slice(0, 220) : null,
        programmeId,
        programmeName: raw.programmeName ? String(raw.programmeName).trim().slice(0, 220) : null,
        status: evaluation.status,
        completedUnits,
        requiredUnits,
        outstandingUnits: evaluation.outstandingUnits,
        outstandingAssessments,
        outstandingExaminations,
        finalResultsApproved,
        programmeCompletionConfirmed,
        awardClassification: raw.awardClassification
          ? String(raw.awardClassification).trim().slice(0, 100)
          : null,
        reasons: evaluation.reasons,
        reviewNotes: raw.reviewNotes ? String(raw.reviewNotes).trim().slice(0, 1000) : null,
      })
      .onConflictDoUpdate({
        target: [graduateEligibility.graduationEventId, graduateEligibility.studentId],
        set: {
          studentName: raw.studentName ? String(raw.studentName).trim().slice(0, 220) : undefined,
          programmeId,
          programmeName: raw.programmeName ? String(raw.programmeName).trim().slice(0, 220) : undefined,
          // Never auto-set APPROVED during evaluation
          status: evaluation.status,
          completedUnits,
          requiredUnits,
          outstandingUnits: evaluation.outstandingUnits,
          outstandingAssessments,
          outstandingExaminations,
          finalResultsApproved,
          programmeCompletionConfirmed,
          awardClassification: raw.awardClassification
            ? String(raw.awardClassification).trim().slice(0, 100)
            : null,
          reasons: evaluation.reasons,
          reviewNotes: raw.reviewNotes ? String(raw.reviewNotes).trim().slice(0, 1000) : null,
          approvedBy: null,
          approvedAt: null,
          updatedAt: new Date(),
        },
      })
      .returning();

    await recordAudit(db, {
      actorUid: actor.uid,
      eventId: validEventId,
      action: 'GRADUATE_ELIGIBILITY_EVALUATED',
      resourceType: 'GRADUATE_ELIGIBILITY',
      resourceId: upserted.id,
      afterState: { studentId, status: upserted.status, reasons: evaluation.reasons },
    });

    const ntf = buildEligibilityNotification(event.title, upserted.status);
    await dispatchPortalNotification({
      recipientUid: studentId,
      ...ntf,
      metadata: { graduationEventId: validEventId, eligibilityId: upserted.id },
    });

    return mapEligibility(upserted);
  },

  async approveEligibility(
    eventId: string,
    eligibilityId: string,
    raw: Record<string, unknown>,
    actor: EventAuthenticatedUser
  ): Promise<GraduateEligibility> {
    const validEventId = assertValidUuid(eventId, 'graduation event ID');
    const validEligId = assertValidUuid(eligibilityId, 'eligibility ID');
    const event = await this.getEventById(validEventId);

    const [existing] = await db
      .select()
      .from(graduateEligibility)
      .where(
        and(
          eq(graduateEligibility.id, validEligId),
          eq(graduateEligibility.graduationEventId, validEventId)
        )
      )
      .limit(1);

    if (!existing) {
      throw new EventApiError(404, 'ELIGIBILITY_NOT_FOUND', 'Eligibility record not found.');
    }
    if (existing.status === 'NOT_ELIGIBLE') {
      throw new EventApiError(
        409,
        'CANNOT_APPROVE_INELIGIBLE',
        'Cannot approve a student who is currently evaluated as NOT_ELIGIBLE. Resolve academic deficiencies first.'
      );
    }

    const [updated] = await db
      .update(graduateEligibility)
      .set({
        status: 'APPROVED',
        approvedBy: actor.uid,
        approvedAt: new Date(),
        awardClassification: raw.awardClassification
          ? String(raw.awardClassification).trim().slice(0, 100)
          : existing.awardClassification,
        reviewNotes: raw.reviewNotes
          ? String(raw.reviewNotes).trim().slice(0, 1000)
          : existing.reviewNotes,
        updatedAt: new Date(),
      })
      .where(eq(graduateEligibility.id, validEligId))
      .returning();

    await recordAudit(db, {
      actorUid: actor.uid,
      eventId: validEventId,
      action: 'GRADUATE_ELIGIBILITY_APPROVED',
      resourceType: 'GRADUATE_ELIGIBILITY',
      resourceId: updated.id,
      beforeState: { status: existing.status },
      afterState: { status: 'APPROVED', approvedBy: actor.uid },
    });

    const ntf = buildEligibilityNotification(event.title, 'APPROVED');
    await dispatchPortalNotification({
      recipientUid: updated.studentId,
      ...ntf,
      metadata: { graduationEventId: validEventId, eligibilityId: updated.id },
    });

    return mapEligibility(updated);
  },

  async registerStudent(
    eventId: string,
    raw: Record<string, unknown>,
    actor: EventAuthenticatedUser
  ): Promise<GraduationRegistration> {
    const validEventId = assertValidUuid(eventId, 'graduation event ID');
    // Strictly derive studentId from authenticated session; never trust req.body.studentId
    const studentId = actor.uid;
    const studentName = actor.displayName || 'Student';

    const event = await this.getEventById(validEventId);
    const windowCheck = isRegistrationWindowOpen(event);
    if (!windowCheck.open) {
      throw new EventApiError(400, 'REGISTRATION_CLOSED', windowCheck.reason ?? 'Registration is closed.');
    }

    const validation = validateGraduationRegistration(
      {
        attendanceConfirmed: Boolean(raw.attendanceConfirmed),
        guestCount: Number(raw.guestCount ?? 0),
        gownSize: raw.gownSize ? String(raw.gownSize) : null,
        remarks: raw.remarks ? String(raw.remarks) : null,
      },
      event
    );
    if (!validation.valid) {
      throw new EventApiError(400, 'INVALID_REGISTRATION', validation.errors.join(' '));
    }

    const [elig] = await db
      .select()
      .from(graduateEligibility)
      .where(
        and(
          eq(graduateEligibility.graduationEventId, validEventId),
          eq(graduateEligibility.studentId, studentId)
        )
      )
      .limit(1);

    if (!elig || !canStudentRegisterWithEligibility(elig.status)) {
      throw new EventApiError(
        403,
        'NOT_ELIGIBLE_FOR_GRADUATION',
        'You must be evaluated as eligible or approved by the Academic Registry before registering for graduation.'
      );
    }

    try {
      const result = await db.transaction(async (tx) => {
        const [registration] = await tx
          .insert(graduationRegistrations)
          .values({
            graduationEventId: validEventId,
            studentId,
            studentName: elig.studentName || studentName,
            status: 'SUBMITTED',
            attendanceConfirmed: Boolean(raw.attendanceConfirmed),
            guestCount: validation.guestCount,
            gownSize: validation.gownSize,
            remarks: raw.remarks ? String(raw.remarks).trim().slice(0, 600) : null,
          })
          .returning();

        const clearanceRows = await tx
          .insert(graduationClearances)
          .values(
            REQUIRED_CLEARANCE_DEPARTMENTS.map((department) => ({
              registrationId: registration.id,
              department,
              status: 'PENDING' as const,
            }))
          )
          .returning();

        return mapRegistration(registration, clearanceRows.map(mapClearance));
      });

      await recordAudit(db, {
        actorUid: studentId,
        eventId: validEventId,
        action: 'GRADUATION_REGISTRATION_SUBMITTED',
        resourceType: 'GRADUATION_REGISTRATION',
        resourceId: result.id,
        afterState: {
          studentId,
          status: result.status,
          guestCount: result.guestCount,
          gownSize: result.gownSize,
        },
      });

      const ntf = buildRegistrationNotification(event.title, 'SUBMITTED');
      await dispatchPortalNotification({
        recipientUid: studentId,
        ...ntf,
        metadata: { graduationEventId: validEventId, registrationId: result.id },
      });

      return result;
    } catch (err) {
      if (getPgErrorCode(err) === '23505') {
        throw new EventApiError(
          409,
          'DUPLICATE_REGISTRATION',
          'You have already submitted a graduation registration for this ceremony.'
        );
      }
      throw err;
    }
  },

  async listRegistrations(eventId: string): Promise<GraduationRegistration[]> {
    const validEventId = assertValidUuid(eventId, 'graduation event ID');
    const regs = await db
      .select()
      .from(graduationRegistrations)
      .where(eq(graduationRegistrations.graduationEventId, validEventId))
      .orderBy(desc(graduationRegistrations.submittedAt));

    if (regs.length === 0) return [];
    const regIds = regs.map((r) => r.id);
    const clearances = await db
      .select()
      .from(graduationClearances)
      .where(inArray(graduationClearances.registrationId, regIds));

    const byReg = new Map<string, GraduationClearance[]>();
    for (const c of clearances) {
      const list = byReg.get(c.registrationId) ?? [];
      list.push(mapClearance(c));
      byReg.set(c.registrationId, list);
    }

    return regs.map((r) => mapRegistration(r, byReg.get(r.id) ?? []));
  },

  async reviewRegistration(
    registrationId: string,
    raw: Record<string, unknown>,
    actor: EventAuthenticatedUser
  ): Promise<GraduationRegistration> {
    const validRegId = assertValidUuid(registrationId, 'registration ID');
    const [existing] = await db
      .select()
      .from(graduationRegistrations)
      .where(eq(graduationRegistrations.id, validRegId))
      .limit(1);
    if (!existing) {
      throw new EventApiError(404, 'REGISTRATION_NOT_FOUND', 'Graduation registration not found.');
    }

    const nextStatus = String(raw.status ?? '').trim().toUpperCase() as GraduationRegistrationStatus;
    if (!['UNDER_REVIEW', 'APPROVED', 'REJECTED'].includes(nextStatus)) {
      throw new EventApiError(
        400,
        'INVALID_REVIEW_STATUS',
        'Review status must be UNDER_REVIEW, APPROVED, or REJECTED.'
      );
    }

    const clearances = await db
      .select()
      .from(graduationClearances)
      .where(eq(graduationClearances.registrationId, validRegId));
    const mappedClearances = clearances.map(mapClearance);

    if (nextStatus === 'APPROVED') {
      const summary = evaluateClearanceSummary(mappedClearances);
      if (!summary.isFullyCleared) {
        throw new EventApiError(
          409,
          'CLEARANCE_INCOMPLETE',
          `Cannot approve registration while departmental clearances remain pending: ${summary.blockingDepartments.join(', ')}.`
        );
      }
      const [elig] = await db
        .select()
        .from(graduateEligibility)
        .where(
          and(
            eq(graduateEligibility.graduationEventId, existing.graduationEventId),
            eq(graduateEligibility.studentId, existing.studentId)
          )
        )
        .limit(1);
      if (!elig || (elig.status !== 'APPROVED' && elig.status !== 'ELIGIBLE')) {
        throw new EventApiError(
          409,
          'ELIGIBILITY_NOT_APPROVED',
          'Student eligibility must be ELIGIBLE or APPROVED before approving registration.'
        );
      }
    }

    const [updated] = await db
      .update(graduationRegistrations)
      .set({
        status: nextStatus,
        seatNumber: raw.seatNumber ? String(raw.seatNumber).trim().slice(0, 40) : existing.seatNumber,
        remarks: raw.remarks !== undefined
          ? raw.remarks
            ? String(raw.remarks).trim().slice(0, 600)
            : null
          : existing.remarks,
        reviewedBy: actor.uid,
        reviewedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(graduationRegistrations.id, validRegId))
      .returning();

    const event = await this.getEventById(existing.graduationEventId).catch(() => null);

    await recordAudit(db, {
      actorUid: actor.uid,
      eventId: existing.graduationEventId,
      action: `GRADUATION_REGISTRATION_${nextStatus}`,
      resourceType: 'GRADUATION_REGISTRATION',
      resourceId: updated.id,
      beforeState: { status: existing.status },
      afterState: { status: nextStatus, seatNumber: updated.seatNumber },
    });

    if (event) {
      const ntf = buildRegistrationNotification(event.title, nextStatus);
      await dispatchPortalNotification({
        recipientUid: updated.studentId,
        ...ntf,
        metadata: { graduationEventId: event.id, registrationId: updated.id },
      });
    }

    return mapRegistration(updated, mappedClearances);
  },

  async updateClearance(
    registrationId: string,
    departmentRaw: string,
    raw: Record<string, unknown>,
    actor: EventAuthenticatedUser
  ): Promise<GraduationClearance> {
    const validRegId = assertValidUuid(registrationId, 'registration ID');
    const department = String(departmentRaw ?? '').trim().toUpperCase() as GraduationClearanceDepartment;
    if (!REQUIRED_CLEARANCE_DEPARTMENTS.includes(department)) {
      throw new EventApiError(
        400,
        'INVALID_DEPARTMENT',
        `Department must be one of: ${REQUIRED_CLEARANCE_DEPARTMENTS.join(', ')}.`
      );
    }

    const requiredPerm = CLEARANCE_DEPARTMENT_PERMISSION[department];
    if (!hasEventPermission(actor, requiredPerm)) {
      throw new EventApiError(
        403,
        'PERMISSION_DENIED',
        `You are not authorised to update ${department} graduation clearance.`
      );
    }

    const nextStatus = String(raw.status ?? '').trim().toUpperCase() as GraduationClearanceStatus;
    const remarks = raw.remarks !== undefined && raw.remarks !== null ? String(raw.remarks).trim().slice(0, 800) : null;

    if (nextStatus === 'WAIVED' && !hasEventPermission(actor, GRADUATION_PERMISSIONS.WAIVE_CLEARANCE)) {
      throw new EventApiError(
        403,
        'WAIVER_FORBIDDEN',
        'You do not have permission to waive graduation clearance obligations.'
      );
    }

    const check = validateClearanceDecision({ status: nextStatus, remarks });
    if (!check.valid) {
      throw new EventApiError(400, 'INVALID_CLEARANCE_DECISION', check.error ?? 'Invalid clearance update.');
    }

    const [reg] = await db
      .select()
      .from(graduationRegistrations)
      .where(eq(graduationRegistrations.id, validRegId))
      .limit(1);
    if (!reg) {
      throw new EventApiError(404, 'REGISTRATION_NOT_FOUND', 'Graduation registration not found.');
    }

    const [existing] = await db
      .select()
      .from(graduationClearances)
      .where(
        and(
          eq(graduationClearances.registrationId, validRegId),
          eq(graduationClearances.department, department)
        )
      )
      .limit(1);

    const [saved] = existing
      ? await db
          .update(graduationClearances)
          .set({
            status: nextStatus,
            remarks,
            reviewedBy: actor.uid,
            reviewedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(graduationClearances.id, existing.id))
          .returning()
      : await db
          .insert(graduationClearances)
          .values({
            registrationId: validRegId,
            department,
            status: nextStatus,
            remarks,
            reviewedBy: actor.uid,
            reviewedAt: new Date(),
          })
          .returning();

    await recordAudit(db, {
      actorUid: actor.uid,
      eventId: reg.graduationEventId,
      action: nextStatus === 'WAIVED' ? 'GRADUATION_CLEARANCE_WAIVED' : 'GRADUATION_CLEARANCE_UPDATED',
      resourceType: 'GRADUATION_CLEARANCE',
      resourceId: saved.id,
      beforeState: existing ? { department, status: existing.status } : null,
      afterState: { department, status: nextStatus, remarks },
    });

    const event = await this.getEventById(reg.graduationEventId).catch(() => null);
    if (event) {
      const ntf = buildClearanceNotification(event.title, department, nextStatus);
      await dispatchPortalNotification({
        recipientUid: reg.studentId,
        ...ntf,
        metadata: { graduationEventId: event.id, registrationId: reg.id, department },
      });
    }

    return mapClearance(saved);
  },

  async getDashboardSummary(eventId: string): Promise<GraduationDashboardSummary> {
    const validEventId = assertValidUuid(eventId, 'graduation event ID');
    const event = await this.getEventById(validEventId);
    const [eligRows, regRows] = await Promise.all([
      this.listEligibility(validEventId),
      this.listRegistrations(validEventId),
    ]);

    const eligibilityByStatus: Record<string, number> = {};
    const eligibleStudents = new Set<string>();
    const approvedEligStudents = new Set<string>();
    for (const e of eligRows) {
      eligibilityByStatus[e.status] = (eligibilityByStatus[e.status] ?? 0) + 1;
      if (e.status === 'ELIGIBLE' || e.status === 'APPROVED') {
        eligibleStudents.add(e.studentId);
      }
      if (e.status === 'APPROVED') {
        approvedEligStudents.add(e.studentId);
      }
    }

    const registrationsByStatus: Record<string, number> = {};
    const registeredStudents = new Set<string>();
    const approvedRegStudents = new Set<string>();
    let fullyClearedCount = 0;
    let pendingClearanceCount = 0;
    let notClearedCount = 0;

    const deptCounters = new Map<
      GraduationClearanceDepartment,
      { cleared: number; waived: number; pending: number; notCleared: number }
    >();
    for (const dept of REQUIRED_CLEARANCE_DEPARTMENTS) {
      deptCounters.set(dept, { cleared: 0, waived: 0, pending: 0, notCleared: 0 });
    }

    for (const r of regRows) {
      registrationsByStatus[r.status] = (registrationsByStatus[r.status] ?? 0) + 1;
      if (r.status !== 'WITHDRAWN') {
        registeredStudents.add(r.studentId);
      }
      if (r.status === 'APPROVED') {
        approvedRegStudents.add(r.studentId);
      }
      const cls = r.clearances ?? [];
      const summary = evaluateClearanceSummary(cls);
      if (summary.isFullyCleared) fullyClearedCount += 1;
      else if (summary.notClearedCount > 0) notClearedCount += 1;
      else pendingClearanceCount += 1;

      const byDept = new Map(cls.map((c) => [c.department, c.status]));
      for (const dept of REQUIRED_CLEARANCE_DEPARTMENTS) {
        const counter = deptCounters.get(dept)!;
        const st = byDept.get(dept);
        if (st === 'CLEARED') counter.cleared += 1;
        else if (st === 'WAIVED') counter.waived += 1;
        else if (st === 'NOT_CLEARED') counter.notCleared += 1;
        else counter.pending += 1;
      }
    }

    const totalRegs = regRows.length;
    const departmentProgress = REQUIRED_CLEARANCE_DEPARTMENTS.map((department) => {
      const c = deptCounters.get(department)!;
      const done = c.cleared + c.waived;
      return {
        department,
        ...c,
        total: totalRegs,
        percentage: totalRegs > 0 ? Math.round((done / totalRegs) * 100) : 0,
      };
    });

    return {
      event,
      eligibleStudentsCount: eligibleStudents.size,
      approvedEligibilityCount: approvedEligStudents.size,
      registeredStudentsCount: registeredStudents.size,
      approvedRegistrationsCount: approvedRegStudents.size,
      fullyClearedCount,
      pendingClearanceCount,
      notClearedCount,
      departmentProgress,
      registrationsByStatus,
      eligibilityByStatus,
    };
  },

  async getStudentGraduationOverview(actor: EventAuthenticatedUser) {
    const event = await this.getPublicActiveGraduation();
    if (!event) {
      return {
        event: null,
        countdown: null,
        eligibility: null,
        registration: null,
        clearanceSummary: null,
        registrationWindow: { open: false, reason: 'No graduation ceremony is currently published.' },
      };
    }

    const [elig] = await db
      .select()
      .from(graduateEligibility)
      .where(
        and(
          eq(graduateEligibility.graduationEventId, event.id),
          eq(graduateEligibility.studentId, actor.uid)
        )
      )
      .limit(1);

    const [reg] = await db
      .select()
      .from(graduationRegistrations)
      .where(
        and(
          eq(graduationRegistrations.graduationEventId, event.id),
          eq(graduationRegistrations.studentId, actor.uid)
        )
      )
      .limit(1);

    let mappedReg: GraduationRegistration | null = null;
    let clearanceSummary = null;
    if (reg) {
      const cls = await db
        .select()
        .from(graduationClearances)
        .where(eq(graduationClearances.registrationId, reg.id));
      const mappedCls = cls.map(mapClearance);
      mappedReg = mapRegistration(reg, mappedCls);
      clearanceSummary = evaluateClearanceSummary(mappedCls);
    }

    return {
      event,
      countdown: calculateCountdown(event.ceremonyDate),
      eligibility: elig ? mapEligibility(elig) : null,
      registration: mappedReg,
      clearanceSummary,
      registrationWindow: isRegistrationWindowOpen(event),
    };
  },
};
