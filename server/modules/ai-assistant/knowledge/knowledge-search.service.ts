import crypto from 'node:crypto';
import { INITIAL_KNOWLEDGE_ARTICLES } from '../../../../src/data/chatbotKnowledgeData.ts';
import type { AiAssistantStoreSlice } from '../ai-assistant.types.ts';

export interface KnowledgeSearchHit {
  sourceType: 'DOCUMENT_CHUNK' | 'APPROVED_ARTICLE';
  sourceId: string;
  title: string;
  snippet: string;
  score: number;
  citations: string[];
}

const STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'are',
  'what',
  'how',
  'who',
  'where',
  'when',
  'can',
  'you',
  'your',
  'about',
  'with',
  'from',
  'this',
  'that',
  'have',
  'has',
  'will',
  'would',
  'does',
  'into',
  'our',
  'all',
  'je',
  'na',
  'ya',
  'wa',
  'kwa',
  'ni',
  'au',
  'kuhusu',
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
}

function scoreOverlap(queryTokens: string[], targetText: string): number {
  if (queryTokens.length === 0) return 0;
  const hay = targetText.toLowerCase();
  const hayTokens = new Set(tokenize(hay));
  let matched = 0;
  for (const token of queryTokens) {
    if (hayTokens.has(token) || hay.includes(token)) matched++;
  }
  return matched / queryTokens.length;
}

export function searchPublishedKnowledge(
  slice: AiAssistantStoreSlice,
  query: string,
  limit = 4
): KnowledgeSearchHit[] {
  const queryTokens = tokenize(query);
  if (queryTokens.length === 0) return [];

  const publishedDocIds = new Set(
    slice.documents.filter((d) => d.status === 'PUBLISHED').map((d) => d.id)
  );
  const hits: KnowledgeSearchHit[] = [];

  for (const chunk of slice.chunks) {
    if (!publishedDocIds.has(chunk.documentId)) continue;
    const score = scoreOverlap(queryTokens, `${chunk.documentTitle} ${chunk.content}`);
    if (score >= 0.25) {
      hits.push({
        sourceType: 'DOCUMENT_CHUNK',
        sourceId: chunk.documentId,
        title: chunk.documentTitle,
        snippet: chunk.content.slice(0, 500),
        score,
        citations: [chunk.documentTitle],
      });
    }
  }

  for (const art of INITIAL_KNOWLEDGE_ARTICLES) {
    if (art.status !== 'PUBLISHED') continue;
    const haystack = `${art.question} ${art.answer} ${art.keywords.join(' ')}`;
    const score = scoreOverlap(queryTokens, haystack);
    if (score >= 0.25) {
      hits.push({
        sourceType: 'APPROVED_ARTICLE',
        sourceId: art.id,
        title: art.question,
        snippet: art.answer.slice(0, 500),
        score: score + 0.05, // Slight preference for curated Q&A
        citations: art.citations,
      });
    }
  }

  return hits.sort((a, b) => b.score - a.score).slice(0, limit);
}

export function recordUnansweredQuery(
  slice: AiAssistantStoreSlice,
  query: string,
  language: 'en' | 'sw'
): void {
  const normalized = query.trim().slice(0, 400);
  if (!normalized) return;
  const now = new Date().toISOString();
  const existing = slice.unansweredQueries.find(
    (u) => u.query.toLowerCase() === normalized.toLowerCase()
  );
  if (existing) {
    existing.occurrences += 1;
    existing.lastAskedAt = now;
    existing.status = 'OPEN';
    return;
  }
  slice.unansweredQueries.unshift({
    id: `uq-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    query: normalized,
    language,
    status: 'OPEN',
    occurrences: 1,
    firstAskedAt: now,
    lastAskedAt: now,
  });
  if (slice.unansweredQueries.length > 500) {
    slice.unansweredQueries.length = 500;
  }
}
