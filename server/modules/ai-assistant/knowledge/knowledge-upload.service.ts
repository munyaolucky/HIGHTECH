import crypto from 'node:crypto';
import path from 'node:path';
import type {
  AiAssistantStoreSlice,
  KnowledgeChunkRecord,
  KnowledgeDocumentRecord,
  KnowledgeDocumentStatus,
} from '../ai-assistant.types.ts';
import { assertQuotaAvailable } from './knowledge-quota.service.ts';

const ALLOWED_EXTENSIONS = new Set(['.pdf', '.txt', '.md', '.csv', '.json', '.docx']);
const CHUNK_CHAR_SIZE = 900;
const CHUNK_OVERLAP = 120;

export class KnowledgeUploadError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

function isDisallowedExecutableBuffer(buf: Buffer): boolean {
  if (buf.length >= 2 && buf[0] === 0x4d && buf[1] === 0x5a) return true; // PE / MZ
  if (
    buf.length >= 4 &&
    buf[0] === 0x7f &&
    buf[1] === 0x45 &&
    buf[2] === 0x4c &&
    buf[3] === 0x46
  ) {
    return true; // ELF
  }
  if (buf.length >= 2 && buf[0] === 0x23 && buf[1] === 0x21) return true; // Shebang script
  const head = buf.subarray(0, 64).toString('utf8').toLowerCase();
  if (head.includes('<script') || head.includes('<!doctype html')) return true;
  return false;
}

export function extractTextFromKnowledgeBuffer(
  buffer: Buffer,
  extension: string
): string {
  if (extension === '.txt' || extension === '.md' || extension === '.csv' || extension === '.json') {
    return buffer.toString('utf8').replace(/\r\n/g, '\n').trim();
  }

  if (extension === '.pdf') {
    // Lightweight text stream extraction from uncompressed/readable PDF strings (never evals).
    const raw = buffer.toString('latin1');
    const textMatches = raw.match(/\(([^()\\]{3,})\)/g) ?? [];
    const extracted = textMatches
      .map((segment) => segment.slice(1, -1))
      .filter((s) => /[a-zA-Z0-9]{2,}/.test(s))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    return extracted;
  }

  if (extension === '.docx') {
    // Extract readable UTF-8 XML/text segments for simple indexing without executing macros.
    const raw = buffer.toString('utf8').replace(/<[^>]+>/g, ' ').replace(/[^\x20-\x7E\n]/g, ' ');
    return raw.replace(/\s+/g, ' ').trim();
  }

  return '';
}

export function chunkKnowledgeText(
  documentId: string,
  documentTitle: string,
  text: string
): KnowledgeChunkRecord[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];

  const chunks: KnowledgeChunkRecord[] = [];
  let start = 0;
  let index = 0;
  while (start < cleaned.length) {
    const end = Math.min(cleaned.length, start + CHUNK_CHAR_SIZE);
    const content = cleaned.slice(start, end).trim();
    if (content.length > 0) {
      chunks.push({
        id: `kchk-${documentId}-${index}`,
        documentId,
        documentTitle,
        sectionIndex: index,
        content,
        tokenCount: content.split(/\s+/).filter(Boolean).length,
      });
      index++;
    }
    if (end >= cleaned.length) break;
    start = Math.max(start + 1, end - CHUNK_OVERLAP);
  }
  return chunks;
}

export function uploadKnowledgeDocument(
  slice: AiAssistantStoreSlice,
  input: {
    title: string;
    fileName: string;
    mimeType?: string;
    category?: string;
    buffer: Buffer;
    status?: KnowledgeDocumentStatus;
    actorId: string;
    actorName: string;
  }
): KnowledgeDocumentRecord {
  const fileName = path.basename(input.fileName || '').trim();
  const ext = path.extname(fileName).toLowerCase();

  if (!fileName || !ALLOWED_EXTENSIONS.has(ext)) {
    throw new KnowledgeUploadError(
      `Unsupported file type "${ext || 'unknown'}". Allowed formats: PDF, TXT, MD, CSV, JSON, DOCX.`
    );
  }

  if (!Buffer.isBuffer(input.buffer) || input.buffer.length === 0) {
    throw new KnowledgeUploadError('Uploaded file content is empty.');
  }

  if (isDisallowedExecutableBuffer(input.buffer)) {
    throw new KnowledgeUploadError(
      'File rejected: executable, script, or HTML payloads are not permitted in the knowledge space.'
    );
  }

  if (ext === '.pdf') {
    const magic = input.buffer.subarray(0, 5).toString('latin1');
    if (magic !== '%PDF-') {
      throw new KnowledgeUploadError('File rejected: invalid PDF signature.');
    }
  }

  // Strictly enforce configured 100 MB (default) backend quota.
  assertQuotaAvailable(slice, input.buffer.length);

  const title = (input.title || path.basename(fileName, ext)).trim().slice(0, 160);
  const checksumSha256 = crypto.createHash('sha256').update(input.buffer).digest('hex');
  const extractedText = extractTextFromKnowledgeBuffer(input.buffer, ext);

  const existingSameTitle = slice.documents.filter(
    (d) => d.title.toLowerCase() === title.toLowerCase()
  );
  const version =
    existingSameTitle.length > 0
      ? Math.max(...existingSameTitle.map((d) => d.version)) + 1
      : 1;

  const docId = `kdoc-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
  const chunks = chunkKnowledgeText(docId, title, extractedText);
  const now = new Date().toISOString();
  const status: KnowledgeDocumentStatus =
    input.status === 'PUBLISHED' || input.status === 'ARCHIVED' ? input.status : 'DRAFT';

  const doc: KnowledgeDocumentRecord = {
    id: docId,
    title,
    fileName,
    extension: ext,
    mimeType: input.mimeType || 'application/octet-stream',
    category: (input.category || 'GENERAL').trim().toUpperCase(),
    sizeBytes: input.buffer.length,
    checksumSha256,
    version,
    status,
    indexed: chunks.length > 0,
    chunkCount: chunks.length,
    extractedTextPreview: extractedText.slice(0, 320),
    uploadedById: input.actorId,
    uploadedByName: input.actorName,
    uploadedAt: now,
    updatedAt: now,
    publishedAt: status === 'PUBLISHED' ? now : undefined,
  };

  slice.documents.unshift(doc);
  slice.chunks.push(...chunks);
  return doc;
}

export function updateKnowledgeDocumentStatus(
  slice: AiAssistantStoreSlice,
  documentId: string,
  status: KnowledgeDocumentStatus
): KnowledgeDocumentRecord {
  const doc = slice.documents.find((d) => d.id === documentId);
  if (!doc) throw new KnowledgeUploadError('Knowledge document not found.', 404);
  const now = new Date().toISOString();
  doc.status = status;
  doc.updatedAt = now;
  if (status === 'PUBLISHED' && !doc.publishedAt) {
    doc.publishedAt = now;
  }
  return doc;
}

export function deleteKnowledgeDocument(
  slice: AiAssistantStoreSlice,
  documentId: string
): KnowledgeDocumentRecord {
  const idx = slice.documents.findIndex((d) => d.id === documentId);
  if (idx < 0) throw new KnowledgeUploadError('Knowledge document not found.', 404);
  const [removed] = slice.documents.splice(idx, 1);
  slice.chunks = slice.chunks.filter((c) => c.documentId !== documentId);
  return removed;
}
