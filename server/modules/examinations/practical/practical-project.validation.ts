export type ProjectSubmissionType = 'FILE' | 'TEXT' | 'CODE' | 'URL' | 'MULTIPLE_FILES';

export interface CreatePracticalTaskInput {
  assessmentId: string;
  title: string;
  instructions: string;
  submissionType: ProjectSubmissionType;
  maximumFileSizeMb: number;
  allowedExtensions?: string[];
  maximumMarks: number;
  dueAt?: string;
  sequenceNumber: number;
}

export interface CreateSubmissionInput {
  taskId: string;
  content?: string;
  url?: string;
  changeDescription?: string;
}

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Preliminary allowlist for project submission extensions.
 * Packet Tracer (.pkt) and executable formats are excluded by default until
 * server-side file-signature scanning is explicitly enabled by IT security.
 */
export const ALLOWED_PROJECT_EXTENSIONS = new Set([
  'pdf',
  'docx',
  'xlsx',
  'pptx',
  'txt',
  'csv',
  'jpg',
  'jpeg',
  'png',
  'zip',
  'py',
  'js',
  'ts',
  'html',
  'css',
  'sql',
  'json',
  'drawio',
]);

export function validateCreateTask(input: CreatePracticalTaskInput): string[] {
  const errors: string[] = [];

  if (!input.assessmentId || !UUID_PATTERN.test(input.assessmentId)) {
    errors.push('A valid assessment ID is required.');
  }

  if (!input.title?.trim()) {
    errors.push('Task title is required.');
  }

  if (!input.instructions?.trim()) {
    errors.push('Task instructions are required.');
  }

  if (
    !Number.isInteger(input.maximumFileSizeMb) ||
    input.maximumFileSizeMb < 1 ||
    input.maximumFileSizeMb > 100
  ) {
    errors.push('Maximum file size must be 1–100 MB.');
  }

  if (!Number.isFinite(input.maximumMarks) || input.maximumMarks <= 0) {
    errors.push('Maximum marks must be greater than zero.');
  }

  if (!Number.isInteger(input.sequenceNumber) || input.sequenceNumber < 1) {
    errors.push('Sequence number must be positive.');
  }

  for (const extension of input.allowedExtensions ?? []) {
    const normalized = String(extension).toLowerCase().replace(/^\./, '').trim();
    if (!ALLOWED_PROJECT_EXTENSIONS.has(normalized)) {
      errors.push(`File extension not permitted: ${extension}`);
    }
  }

  if (input.dueAt && !Number.isFinite(Date.parse(input.dueAt))) {
    errors.push('Invalid submission deadline.');
  }

  return errors;
}

export function validateSubmission(input: CreateSubmissionInput): string[] {
  const errors: string[] = [];

  if (!input.taskId || !UUID_PATTERN.test(input.taskId)) {
    errors.push('A valid task ID is required.');
  }

  if (input.content !== undefined && input.content.length > 100_000) {
    errors.push('Text submission is too large.');
  }

  if (input.url !== undefined && input.url.trim() !== '') {
    try {
      const parsed = new URL(input.url.trim());
      if (parsed.protocol !== 'https:') {
        errors.push('Only valid HTTPS URLs are accepted.');
      }
    } catch {
      errors.push('Only valid HTTPS URLs are accepted.');
    }
  }

  if (!input.content?.trim() && !input.url?.trim()) {
    errors.push('Provide submission content or a valid URL.');
  }

  if (input.changeDescription && input.changeDescription.length > 1000) {
    errors.push('Change description is too long.');
  }

  return errors;
}
