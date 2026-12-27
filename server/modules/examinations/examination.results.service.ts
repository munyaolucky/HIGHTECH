export type ResultBatchStatus =
  | 'DRAFT'
  | 'PENDING_MODERATION'
  | 'MODERATED'
  | 'APPROVED'
  | 'PUBLISHED'
  | 'RECALLED';

export type ResultBatchAction =
  | 'SUBMITTED'
  | 'MODERATED'
  | 'APPROVED'
  | 'RETURNED'
  | 'REJECTED'
  | 'PUBLISHED'
  | 'RECALLED';

export interface ResultApprovalEntry {
  id: string;
  batchId: string;
  action: ResultBatchAction;
  actorId: string;
  remarks: string;
  createdAt: string;
}

export interface ResultBatchRecord {
  id: string;
  examinationId: string;
  batchNumber: number;
  status: ResultBatchStatus;
  candidateCount: number;
  outstandingMarksCount: number;
  createdBy: string;
  moderatedBy?: string;
  approvedBy?: string;
  publishedBy?: string;
  publicationReference?: string;
  publishedAt?: string;
  recalledAt?: string;
  recallReason?: string;
  history: ResultApprovalEntry[];
  updatedAt: string;
}

export type TransitionOutcome =
  | { ok: true; batch: ResultBatchRecord }
  | { ok: false; status: number; message: string };

function makeEntry(
  batchId: string,
  action: ResultBatchAction,
  actorId: string,
  remarks: string
): ResultApprovalEntry {
  return {
    id: `${batchId}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    batchId,
    action,
    actorId,
    remarks: remarks.trim(),
    createdAt: new Date().toISOString(),
  };
}

export function submitBatchForModeration(
  batch: ResultBatchRecord,
  actorId: string,
  remarks: string
): TransitionOutcome {
  if (batch.status !== 'DRAFT') {
    return {
      ok: false,
      status: 409,
      message: 'Only DRAFT result batches can be submitted for moderation.',
    };
  }
  if (batch.outstandingMarksCount > 0) {
    return {
      ok: false,
      status: 409,
      message: `Cannot submit batch: ${batch.outstandingMarksCount} candidate script(s) still have outstanding marks.`,
    };
  }
  if (!remarks.trim()) {
    return {
      ok: false,
      status: 400,
      message: 'Provide submission remarks before forwarding for moderation.',
    };
  }
  const now = new Date().toISOString();
  return {
    ok: true,
    batch: {
      ...batch,
      status: 'PENDING_MODERATION',
      updatedAt: now,
      history: [...batch.history, makeEntry(batch.id, 'SUBMITTED', actorId, remarks)],
    },
  };
}

export function moderateResultBatch(
  batch: ResultBatchRecord,
  actorId: string,
  remarks: string
): TransitionOutcome {
  if (batch.status !== 'PENDING_MODERATION') {
    return {
      ok: false,
      status: 409,
      message: 'Only batches PENDING_MODERATION can be moderated.',
    };
  }
  if (batch.outstandingMarksCount > 0) {
    return {
      ok: false,
      status: 409,
      message: 'All candidate scripts must be completely marked before moderation.',
    };
  }
  if (!remarks.trim()) {
    return {
      ok: false,
      status: 400,
      message: 'Moderation remarks are required.',
    };
  }
  const now = new Date().toISOString();
  return {
    ok: true,
    batch: {
      ...batch,
      status: 'MODERATED',
      moderatedBy: actorId,
      updatedAt: now,
      history: [...batch.history, makeEntry(batch.id, 'MODERATED', actorId, remarks)],
    },
  };
}

export function returnResultBatch(
  batch: ResultBatchRecord,
  actorId: string,
  remarks: string
): TransitionOutcome {
  if (batch.status !== 'PENDING_MODERATION' && batch.status !== 'MODERATED') {
    return {
      ok: false,
      status: 409,
      message: 'Only batches under moderation or awaiting approval can be returned.',
    };
  }
  if (!remarks.trim()) {
    return {
      ok: false,
      status: 400,
      message: 'Explain why the batch is being returned for correction.',
    };
  }
  const now = new Date().toISOString();
  return {
    ok: true,
    batch: {
      ...batch,
      status: 'DRAFT',
      updatedAt: now,
      history: [...batch.history, makeEntry(batch.id, 'RETURNED', actorId, remarks)],
    },
  };
}

export function approveResultBatch(
  batch: ResultBatchRecord,
  actorId: string,
  remarks: string
): TransitionOutcome {
  if (batch.status !== 'MODERATED') {
    return {
      ok: false,
      status: 409,
      message: 'Result batches must be MODERATED before approval.',
    };
  }
  if (batch.outstandingMarksCount > 0) {
    return {
      ok: false,
      status: 409,
      message: 'Cannot approve batch with outstanding unmarked scripts.',
    };
  }
  if (batch.moderatedBy && batch.moderatedBy === actorId) {
    return {
      ok: false,
      status: 403,
      message: 'Separation of duties violation: approver must differ from the moderator.',
    };
  }
  if (!remarks.trim()) {
    return {
      ok: false,
      status: 400,
      message: 'Approval remarks are required.',
    };
  }
  const now = new Date().toISOString();
  return {
    ok: true,
    batch: {
      ...batch,
      status: 'APPROVED',
      approvedBy: actorId,
      updatedAt: now,
      history: [...batch.history, makeEntry(batch.id, 'APPROVED', actorId, remarks)],
    },
  };
}

export function publishResultBatch(
  batch: ResultBatchRecord,
  actorId: string,
  publicationReference: string,
  remarks: string
): TransitionOutcome {
  if (batch.status !== 'APPROVED') {
    return {
      ok: false,
      status: 409,
      message: 'Result batches must be APPROVED before publication.',
    };
  }
  if (batch.outstandingMarksCount > 0) {
    return {
      ok: false,
      status: 409,
      message: 'Cannot publish batch with outstanding unmarked scripts.',
    };
  }
  if (!publicationReference.trim()) {
    return {
      ok: false,
      status: 400,
      message: 'A unique publication reference is required.',
    };
  }
  if (!remarks.trim()) {
    return {
      ok: false,
      status: 400,
      message: 'Publication remarks are required.',
    };
  }
  const now = new Date().toISOString();
  return {
    ok: true,
    batch: {
      ...batch,
      status: 'PUBLISHED',
      publishedBy: actorId,
      publicationReference: publicationReference.trim(),
      publishedAt: now,
      updatedAt: now,
      history: [...batch.history, makeEntry(batch.id, 'PUBLISHED', actorId, remarks)],
    },
  };
}

export function recallResultBatch(
  batch: ResultBatchRecord,
  actorId: string,
  reason: string
): TransitionOutcome {
  if (batch.status !== 'PUBLISHED') {
    return {
      ok: false,
      status: 409,
      message: 'Only PUBLISHED batches can be recalled.',
    };
  }
  if (!reason.trim()) {
    return {
      ok: false,
      status: 400,
      message: 'A recall reason is required.',
    };
  }
  const now = new Date().toISOString();
  return {
    ok: true,
    batch: {
      ...batch,
      status: 'RECALLED',
      recalledAt: now,
      recallReason: reason.trim(),
      updatedAt: now,
      history: [...batch.history, makeEntry(batch.id, 'RECALLED', actorId, reason)],
    },
  };
}
