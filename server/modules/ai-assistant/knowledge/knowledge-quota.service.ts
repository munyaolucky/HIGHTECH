import {
  DEFAULT_AI_KNOWLEDGE_QUOTA_BYTES,
  MAX_AI_KNOWLEDGE_QUOTA_BYTES,
  MIN_AI_KNOWLEDGE_QUOTA_BYTES,
  type AiAssistantStoreSlice,
} from '../ai-assistant.types.ts';

export interface KnowledgeQuotaStatus {
  quotaBytes: number;
  usedBytes: number;
  remainingBytes: number;
  usagePercent: number;
  documentCount: number;
  publishedDocumentCount: number;
}

export class KnowledgeQuotaExceededError extends Error {
  statusCode = 413;
  quota: KnowledgeQuotaStatus;
  constructor(message: string, quota: KnowledgeQuotaStatus) {
    super(message);
    this.quota = quota;
  }
}

export function getKnowledgeQuotaStatus(slice: AiAssistantStoreSlice): KnowledgeQuotaStatus {
  const quotaBytes =
    typeof slice.settings.quotaBytes === 'number' && slice.settings.quotaBytes > 0
      ? slice.settings.quotaBytes
      : DEFAULT_AI_KNOWLEDGE_QUOTA_BYTES;

  // Archived documents still consume storage unless permanently deleted.
  const usedBytes = slice.documents.reduce((sum, doc) => sum + Math.max(0, Number(doc.sizeBytes || 0)), 0);
  const remainingBytes = Math.max(0, quotaBytes - usedBytes);
  const usagePercent =
    quotaBytes > 0 ? Math.min(100, Math.round((usedBytes / quotaBytes) * 1000) / 10) : 0;

  return {
    quotaBytes,
    usedBytes,
    remainingBytes,
    usagePercent,
    documentCount: slice.documents.length,
    publishedDocumentCount: slice.documents.filter((d) => d.status === 'PUBLISHED').length,
  };
}

export function assertQuotaAvailable(slice: AiAssistantStoreSlice, incomingBytes: number): void {
  const status = getKnowledgeQuotaStatus(slice);
  if (incomingBytes <= 0) {
    throw new KnowledgeQuotaExceededError('Uploaded file cannot be empty.', status);
  }
  if (status.usedBytes + incomingBytes > status.quotaBytes) {
    const remainingMb = (status.remainingBytes / (1024 * 1024)).toFixed(2);
    const incomingMb = (incomingBytes / (1024 * 1024)).toFixed(2);
    throw new KnowledgeQuotaExceededError(
      `Storage quota exceeded: file is ${incomingMb} MB but only ${remainingMb} MB remains in the AI Knowledge Space.`,
      status
    );
  }
}

export function updateKnowledgeQuotaBytes(
  slice: AiAssistantStoreSlice,
  newQuotaBytes: number
): KnowledgeQuotaStatus {
  if (
    !Number.isFinite(newQuotaBytes) ||
    newQuotaBytes < MIN_AI_KNOWLEDGE_QUOTA_BYTES ||
    newQuotaBytes > MAX_AI_KNOWLEDGE_QUOTA_BYTES
  ) {
    throw new Error(
      `Quota must be between ${MIN_AI_KNOWLEDGE_QUOTA_BYTES / (1024 * 1024)} MB and ${
        MAX_AI_KNOWLEDGE_QUOTA_BYTES / (1024 * 1024)
      } MB.`
    );
  }
  const current = getKnowledgeQuotaStatus(slice);
  if (newQuotaBytes < current.usedBytes) {
    throw new Error(
      `Quota cannot be lowered below currently used storage (${(
        current.usedBytes /
        (1024 * 1024)
      ).toFixed(2)} MB).`
    );
  }
  slice.settings.quotaBytes = Math.floor(newQuotaBytes);
  return getKnowledgeQuotaStatus(slice);
}
