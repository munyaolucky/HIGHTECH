import crypto from 'node:crypto';
import type {
  AdmissionApplicationRecord,
  AdmissionWorkflowStatus,
} from '../website/website.types.ts';

/**
 * In-memory fallbacks for admissions routes used when PostgreSQL is not configured.
 * Pure functions over an AdmissionApplicationRecord list so they can be unit tested
 * without Express, Drizzle or the JSON store.
 */

export type AdmissionDecisionType =
  | 'APPROVED'
  | 'REJECTED'
  | 'CONDITIONAL'
  | 'DEFERRED'
  | 'WAITLISTED';

export interface MemoryAdmissionRequirement {
  id: string;
  programmeId: string;
  requirementType: string;
  requirementName: string;
  description: string;
  isMandatory: boolean;
  minimumGrade?: string;
  subjectRequirements: unknown[];
  acceptedAlternatives?: unknown;
  displayOrder: number;
  active: boolean;
  createdAt: string;
}

export interface MemoryAdmissionDecision {
  id: string;
  applicationId: string;
  decision: AdmissionDecisionType;
  reason?: string;
  conditions?: string;
  decidedById: string;
  decidedByName: string;
  decidedByRole: string;
  effectiveAt: string | null;
  offerLetterRef?: string;
  offerExpiresAt: string | null;
  createdAt: string;
}

export interface MemoryAdmissionStore {
  requirements: MemoryAdmissionRequirement[];
  decisions: MemoryAdmissionDecision[];
}

export class AdmissionMemoryError extends Error {
  statusCode: number;
  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
    this.name = 'AdmissionMemoryError';
  }
}

export const MAX_DOCUMENT_BYTES = 10 * 1024 * 1024;
export const ALLOWED_DOCUMENT_MIME = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
]);

export function createMemoryAdmissionStore(): MemoryAdmissionStore {
  return { requirements: [], decisions: [] };
}

const newId = (prefix: string) =>
  `${prefix}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}`;

/** Decision type -> application workflow status (in-memory workflow enum). */
export const DECISION_TO_STATUS: Record<AdmissionDecisionType, AdmissionWorkflowStatus> = {
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
  CONDITIONAL: 'DOCUMENTS_REQUIRED',
  DEFERRED: 'UNDER_REVIEW',
  WAITLISTED: 'UNDER_REVIEW',
};

export function createRequirement(
  store: MemoryAdmissionStore,
  input: {
    programmeId: string;
    requirementType: string;
    requirementName: string;
    description?: string;
    isMandatory?: boolean;
    minimumGrade?: string;
    subjectRequirements?: unknown[];
    acceptedAlternatives?: unknown;
    displayOrder?: number;
  },
): MemoryAdmissionRequirement {
  const name = input.requirementName.trim();
  if (!name) throw new AdmissionMemoryError(400, 'requirementName is required');
  const duplicate = store.requirements.find(
    (r) =>
      r.active &&
      r.programmeId === input.programmeId &&
      r.requirementName.toLowerCase() === name.toLowerCase(),
  );
  if (duplicate) {
    throw new AdmissionMemoryError(409, 'This requirement already exists for the programme');
  }
  const record: MemoryAdmissionRequirement = {
    id: newId('req'),
    programmeId: input.programmeId,
    requirementType: input.requirementType,
    requirementName: name,
    description: input.description?.trim() ?? '',
    isMandatory: input.isMandatory ?? true,
    minimumGrade: input.minimumGrade,
    subjectRequirements: input.subjectRequirements ?? [],
    acceptedAlternatives: input.acceptedAlternatives,
    displayOrder: input.displayOrder ?? 0,
    active: true,
    createdAt: new Date().toISOString(),
  };
  store.requirements.push(record);
  return record;
}

export function listRequirements(
  store: MemoryAdmissionStore,
  programmeId: string,
): MemoryAdmissionRequirement[] {
  return store.requirements
    .filter((r) => r.active && r.programmeId === programmeId)
    .sort((a, b) => a.displayOrder - b.displayOrder);
}

function findApplication(apps: AdmissionApplicationRecord[], applicationId: string) {
  const app = apps.find((a) => a.id === applicationId);
  if (!app) throw new AdmissionMemoryError(404, 'Application not found');
  return app;
}

/** Document id format matches the GET fallback: doc-<applicationId>-<index>. */
export function parseDocumentId(documentId: string): { applicationId: string; index: number } | null {
  const match = /^doc-(.+)-(\d+)$/.exec(documentId);
  if (!match) return null;
  return { applicationId: match[1], index: Number(match[2]) };
}

export function uploadDocument(
  apps: AdmissionApplicationRecord[],
  applicationId: string,
  input: {
    documentType: string;
    fileName: string;
    mimeType?: string;
    fileSizeBytes?: number;
  },
) {
  const app = findApplication(apps, applicationId);
  if (input.mimeType && !ALLOWED_DOCUMENT_MIME.has(input.mimeType)) {
    throw new AdmissionMemoryError(415, 'Only PDF, JPEG and PNG documents are accepted');
  }
  if ((input.fileSizeBytes ?? 0) > MAX_DOCUMENT_BYTES) {
    throw new AdmissionMemoryError(413, 'Document exceeds the 10 MB limit');
  }
  const name = input.fileName.trim() || input.documentType;
  const label = input.documentType.trim() || name;
  const existing = app.documents.findIndex(
    (d) => d.name.toLowerCase() === label.toLowerCase(),
  );
  // Re-uploading a document resets it to PENDING for re-verification.
  if (existing >= 0) app.documents[existing] = { name: app.documents[existing].name, status: 'PENDING' };
  else app.documents.push({ name: label, status: 'PENDING' });
  app.updatedAt = new Date().toISOString();
  const index = existing >= 0 ? existing : app.documents.length - 1;
  return {
    id: `doc-${app.id}-${index}`,
    applicationId: app.id,
    documentType: label.toUpperCase().replace(/\s+/g, '_'),
    fileName: name,
    mimeType: input.mimeType ?? null,
    fileSizeBytes: input.fileSizeBytes ?? 0,
    status: 'PENDING' as const,
    createdAt: app.updatedAt,
  };
}

export function verifyDocument(
  apps: AdmissionApplicationRecord[],
  documentId: string,
  input: { status: 'VERIFIED' | 'REJECTED'; rejectionReason?: string },
  actor: { id: string; name: string },
) {
  const parsed = parseDocumentId(documentId);
  if (!parsed) throw new AdmissionMemoryError(404, 'Document not found');
  const app = findApplication(apps, parsed.applicationId);
  const doc = app.documents[parsed.index];
  if (!doc) throw new AdmissionMemoryError(404, 'Document not found');
  if (input.status === 'REJECTED' && !input.rejectionReason?.trim()) {
    throw new AdmissionMemoryError(400, 'A rejection reason is required');
  }
  doc.status = input.status === 'VERIFIED' ? 'VERIFIED' : 'MISSING';
  app.missingDocumentsNote =
    input.status === 'REJECTED'
      ? `${doc.name}: ${input.rejectionReason!.trim()}`
      : app.documents.every((d) => d.status === 'VERIFIED')
        ? null
        : app.missingDocumentsNote ?? null;
  app.reviewedByName = actor.name;
  app.updatedAt = new Date().toISOString();
  return {
    id: documentId,
    applicationId: app.id,
    fileName: doc.name,
    status: input.status,
    verifiedById: actor.id,
    verifiedByName: actor.name,
    verifiedAt: input.status === 'VERIFIED' ? app.updatedAt : null,
    rejectionReason: input.status === 'REJECTED' ? input.rejectionReason!.trim() : null,
  };
}

export function recordDecision(
  store: MemoryAdmissionStore,
  apps: AdmissionApplicationRecord[],
  applicationId: string,
  input: {
    decision: AdmissionDecisionType;
    reason?: string;
    conditions?: string;
    effectiveAt?: string;
    offerLetterRef?: string;
    offerExpiresAt?: string;
  },
  actor: { id: string; name: string; role: string },
): MemoryAdmissionDecision {
  if (!(input.decision in DECISION_TO_STATUS)) {
    throw new AdmissionMemoryError(400, 'Invalid decision type');
  }
  const app = findApplication(apps, applicationId);
  if (input.decision === 'REJECTED' && !input.reason?.trim()) {
    throw new AdmissionMemoryError(400, 'A reason is required when rejecting an application');
  }
  if (['REGISTERED', 'WITHDRAWN'].includes(app.status)) {
    throw new AdmissionMemoryError(409, `Application is already ${app.status}; no further decision is allowed`);
  }
  const record: MemoryAdmissionDecision = {
    id: newId('dec'),
    applicationId,
    decision: input.decision,
    reason: input.reason,
    conditions: input.conditions,
    decidedById: actor.id,
    decidedByName: actor.name,
    decidedByRole: actor.role,
    effectiveAt: input.effectiveAt ? new Date(input.effectiveAt).toISOString() : null,
    offerLetterRef: input.offerLetterRef,
    offerExpiresAt: input.offerExpiresAt ? new Date(input.offerExpiresAt).toISOString() : null,
    createdAt: new Date().toISOString(),
  };
  store.decisions.unshift(record);

  const fromStatus = app.status;
  const toStatus = DECISION_TO_STATUS[input.decision];
  app.status = toStatus;
  app.reviewedByName = actor.name;
  app.approvedByName = input.decision === 'APPROVED' ? actor.name : null;
  app.rejectionReason = input.decision === 'REJECTED' ? input.reason!.trim() : null;
  if (input.decision === 'CONDITIONAL') app.missingDocumentsNote = input.conditions ?? null;
  if (input.offerLetterRef) app.offerLetterRef = input.offerLetterRef;
  if (record.offerExpiresAt) app.offerExpiresAt = record.offerExpiresAt;
  app.updatedAt = record.createdAt;
  app.reviewHistory = [
    ...(app.reviewHistory ?? []),
    {
      id: newId('rev'),
      fromStatus,
      toStatus,
      actorId: actor.id,
      actorName: actor.name,
      note: `${input.decision}${input.reason ? `: ${input.reason}` : ''}`,
      timestamp: record.createdAt,
    },
  ];
  return record;
}

export function listDecisions(store: MemoryAdmissionStore, applicationId: string) {
  return store.decisions.filter((d) => d.applicationId === applicationId);
}
