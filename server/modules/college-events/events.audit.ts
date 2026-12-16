import { randomUUID } from 'node:crypto';
import type { EventAuthenticatedUser } from './events.api.types.ts';
import { collegeEventsRepository } from './events.repository.ts';

export async function recordCollegeEventAudit(params: {
  actor: EventAuthenticatedUser;
  action: string;
  resourceType: string;
  resourceId?: string;
  eventId?: string;
  beforeState?: unknown;
  afterState?: unknown;
  ipAddress?: string;
  userAgent?: string;
}): Promise<void> {
  await collegeEventsRepository.addAuditLog({
    id: randomUUID(),
    actorUid: params.actor.uid,
    eventId: params.eventId ?? params.resourceId ?? null,
    action: params.action,
    resourceType: params.resourceType,
    resourceId: params.resourceId ?? null,
    beforeState: params.beforeState ?? null,
    afterState: params.afterState ?? null,
    ipAddress: params.ipAddress ?? null,
    userAgent: params.userAgent ?? null,
  });
}
