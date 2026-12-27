export const OFFLINE_MATERIALS_CACHE_NAME = 'hitech-authorized-materials-v1';
export const OFFLINE_MATERIALS_INDEX_KEY = 'hitech_offline_materials_v1';

const OFFLINE_ALLOWED_TYPES = new Set([
  'PDF',
  'DOCX',
  'SLIDES',
  'NOTE',
  'NOTES',
  'DOCUMENT',
  'HANDOUT',
]);

const RESTRICTED_MATERIAL_PATTERNS: RegExp[] = [
  /exam[-_\s]?paper/i,
  /answer[-_\s]?key/i,
  /marking[-_\s]?scheme/i,
  /\/api\/student\/exam-pdfs/i,
  /\/api\/student\/exam-sessions/i,
  /\/api\/exams\/pdf/i,
  /\/api\/exam-admin/i,
];

export interface OfflineMaterialInput {
  id: string;
  courseId: string;
  courseCode?: string;
  title: string;
  materialType: string;
  fileUrl: string;
  uploadedByName?: string;
  offlineEligible?: boolean;
}

export interface OfflineMaterialRecord {
  id: string;
  courseId: string;
  courseCode?: string;
  title: string;
  materialType: string;
  fileUrl: string;
  uploadedByName?: string;
  contentType?: string;
  sizeBytes?: number;
  cachedAt: string;
}

export function isOfflineEligibleMaterial(material: {
  materialType?: string | null;
  title?: string | null;
  fileUrl?: string | null;
  offlineEligible?: boolean;
}): boolean {
  if (material.offlineEligible === false) return false;
  const type = String(material.materialType ?? '').trim().toUpperCase();
  if (!OFFLINE_ALLOWED_TYPES.has(type)) return false;
  const fileUrl = String(material.fileUrl ?? '').trim();
  if (!fileUrl) return false;
  // Disallow unsafe URL schemes
  if (/^(javascript|data|vbscript):/i.test(fileUrl)) return false;
  const hay = `${material.title ?? ''} ${fileUrl}`;
  return !RESTRICTED_MATERIAL_PATTERNS.some((pattern) => pattern.test(hay));
}

function readIndex(): OfflineMaterialRecord[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(OFFLINE_MATERIALS_INDEX_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as OfflineMaterialRecord[]) : [];
  } catch {
    return [];
  }
}

function writeIndex(records: OfflineMaterialRecord[]): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(OFFLINE_MATERIALS_INDEX_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

function buildCacheKey(materialId: string): string {
  return `https://offline.hightech.local/materials/${encodeURIComponent(materialId)}`;
}

export function listOfflineMaterials(courseId?: string): OfflineMaterialRecord[] {
  const all = readIndex();
  if (!courseId) return all;
  return all.filter((entry) => entry.courseId === courseId);
}

export function isMaterialCachedOffline(materialId: string): boolean {
  return readIndex().some((entry) => entry.id === materialId);
}

export function isCacheStorageAvailable(): boolean {
  return typeof window !== 'undefined' && 'caches' in window;
}

export async function saveMaterialOffline(
  material: OfflineMaterialInput
): Promise<OfflineMaterialRecord> {
  if (!isOfflineEligibleMaterial(material)) {
    throw new Error(
      'This item is restricted from offline storage. Only authorized notes, PDFs, slides, and handouts can be saved.'
    );
  }
  if (!isCacheStorageAvailable()) {
    throw new Error('Offline storage is not supported in this browser.');
  }

  const parsedUrl = new URL(material.fileUrl, window.location.origin);
  if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') {
    throw new Error('Only HTTP/HTTPS learning materials can be saved offline.');
  }

  const isSameOrigin = parsedUrl.origin === window.location.origin;
  const response = await fetch(parsedUrl.toString(), {
    method: 'GET',
    credentials: isSameOrigin ? 'include' : 'omit',
  });

  if (!response.ok) {
    throw new Error(`Unable to download material for offline use (${response.status}).`);
  }

  const blob = await response.blob();
  const contentType = response.headers.get('content-type') || blob.type || 'application/octet-stream';

  const cache = await window.caches.open(OFFLINE_MATERIALS_CACHE_NAME);
  const cacheResponse = new Response(blob, {
    status: 200,
    headers: {
      'Content-Type': contentType,
      'X-Offline-Material-Id': material.id,
    },
  });
  await cache.put(buildCacheKey(material.id), cacheResponse);

  const record: OfflineMaterialRecord = {
    id: material.id,
    courseId: material.courseId,
    courseCode: material.courseCode,
    title: material.title,
    materialType: material.materialType.toUpperCase(),
    fileUrl: material.fileUrl,
    uploadedByName: material.uploadedByName,
    contentType,
    sizeBytes: blob.size,
    cachedAt: new Date().toISOString(),
  };

  const next = [record, ...readIndex().filter((entry) => entry.id !== material.id)];
  writeIndex(next);
  return record;
}

export async function removeOfflineMaterial(materialId: string): Promise<void> {
  if (isCacheStorageAvailable()) {
    try {
      const cache = await window.caches.open(OFFLINE_MATERIALS_CACHE_NAME);
      await cache.delete(buildCacheKey(materialId));
    } catch {
      // Ignore cache delete failure and still drop metadata
    }
  }
  writeIndex(readIndex().filter((entry) => entry.id !== materialId));
}

function buildSafeFilename(record: OfflineMaterialRecord): string {
  const base = record.title.replace(/[^a-z0-9-_]+/gi, '_').replace(/^_+|_+$/g, '') || 'material';
  const extMap: Record<string, string> = {
    PDF: 'pdf',
    DOCX: 'docx',
    SLIDES: 'pptx',
    NOTE: 'txt',
    NOTES: 'txt',
    DOCUMENT: 'pdf',
    HANDOUT: 'pdf',
  };
  const ext = extMap[record.materialType.toUpperCase()] ?? 'bin';
  return base.toLowerCase().endsWith(`.${ext}`) ? base : `${base}.${ext}`;
}

export async function openOfflineMaterial(materialId: string): Promise<boolean> {
  const record = readIndex().find((entry) => entry.id === materialId);
  if (!record || !isCacheStorageAvailable()) return false;

  const cache = await window.caches.open(OFFLINE_MATERIALS_CACHE_NAME);
  const cached = await cache.match(buildCacheKey(materialId));
  if (!cached) {
    writeIndex(readIndex().filter((entry) => entry.id !== materialId));
    return false;
  }

  const blob = await cached.blob();
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = buildSafeFilename(record);
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  window.setTimeout(() => {
    URL.revokeObjectURL(objectUrl);
  }, 15_000);
  return true;
}

export async function clearOfflineMaterials(): Promise<void> {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(OFFLINE_MATERIALS_INDEX_KEY);
    } catch {
      // Ignore storage removal errors
    }
  }
  if (isCacheStorageAvailable()) {
    try {
      await window.caches.delete(OFFLINE_MATERIALS_CACHE_NAME);
    } catch {
      // Ignore cache delete errors
    }
  }
}

export function formatOfflineBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
