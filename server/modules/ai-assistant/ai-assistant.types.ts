export const DEFAULT_AI_KNOWLEDGE_QUOTA_BYTES = 100 * 1024 * 1024; // 100 MB
export const MIN_AI_KNOWLEDGE_QUOTA_BYTES = 1 * 1024 * 1024; // 1 MB
export const MAX_AI_KNOWLEDGE_QUOTA_BYTES = 1024 * 1024 * 1024; // 1 GB

export type KnowledgeDocumentStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';

export interface KnowledgeChunkRecord {
  id: string;
  documentId: string;
  documentTitle: string;
  sectionIndex: number;
  content: string;
  tokenCount: number;
}

export interface KnowledgeDocumentRecord {
  id: string;
  title: string;
  fileName: string;
  extension: string;
  mimeType: string;
  category: string;
  sizeBytes: number;
  checksumSha256: string;
  version: number;
  status: KnowledgeDocumentStatus;
  indexed: boolean;
  chunkCount: number;
  extractedTextPreview: string;
  uploadedById: string;
  uploadedByName: string;
  uploadedAt: string;
  updatedAt: string;
  publishedAt?: string;
}

export interface AiUnansweredQueryRecord {
  id: string;
  query: string;
  language: 'en' | 'sw';
  status: 'OPEN' | 'RESOLVED';
  resolutionNote?: string;
  occurrences: number;
  firstAskedAt: string;
  lastAskedAt: string;
}

export interface AiFeedbackSummary {
  helpful: number;
  notHelpful: number;
}

export interface AiAssistantSettings {
  enabled: boolean;
  assistantName: string;
  welcomeMessageEn: string;
  welcomeMessageSw: string;
  quotaBytes: number;
  supportOfficeLabel: string;
  supportEmail: string;
  admissionsPath: string;
  portalLoginPath: string;
}

export interface AiAssistantStoreSlice {
  settings: AiAssistantSettings;
  documents: KnowledgeDocumentRecord[];
  chunks: KnowledgeChunkRecord[];
  unansweredQueries: AiUnansweredQueryRecord[];
  feedback: AiFeedbackSummary;
  totalQuestionsAsked: number;
}

export function createDefaultAiSettings(): AiAssistantSettings {
  return {
    enabled: true,
    assistantName: 'HIGHTECH AI Assistant',
    welcomeMessageEn:
      'Welcome to HIGHTECH INTERNATIONAL COLLEGE! Ask me about programmes, admissions, campuses, intakes, or student services.',
    welcomeMessageSw:
      'Karibu HIGHTECH INTERNATIONAL COLLEGE! Niulize kuhusu kozi, udahili, kampasi, au huduma za wanafunzi.',
    quotaBytes: DEFAULT_AI_KNOWLEDGE_QUOTA_BYTES,
    supportOfficeLabel: 'Admissions & Student Support Office',
    supportEmail: 'admissions@hightechcollege.ac.ke',
    admissionsPath: '/apply',
    portalLoginPath: '/portal/login',
  };
}

export function ensureAiAssistantSlice(store: {
  aiAssistant?: AiAssistantStoreSlice;
}): AiAssistantStoreSlice {
  if (!store.aiAssistant) {
    store.aiAssistant = {
      settings: createDefaultAiSettings(),
      documents: [],
      chunks: [],
      unansweredQueries: [],
      feedback: { helpful: 0, notHelpful: 0 },
      totalQuestionsAsked: 0,
    };
  }
  return store.aiAssistant;
}
