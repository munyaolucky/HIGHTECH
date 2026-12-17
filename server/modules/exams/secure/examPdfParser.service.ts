import { GoogleGenAI, Type } from '@google/genai';
import * as mammoth from 'mammoth';
import * as pdfParseMod from 'pdf-parse';
import { SecureExamHttpError } from './secureExam.service.ts';
import type {
  SecureExamOption,
  SecureExamQuestionRecord,
  SecureExamQuestionType,
} from './secureExam.types.ts';

export const MAX_EXAM_UPLOAD_BYTES = 20 * 1024 * 1024; // 20 MB

const GEMINI_OCR_MODEL = 'gemini-4-hydrogen';

export const STUDIO_QUESTION_TYPES: SecureExamQuestionType[] = [
  'SINGLE_CHOICE',
  'MULTIPLE_CHOICE',
  'TRUE_FALSE',
  'FILL_IN_THE_BLANK',
  'SHORT_ANSWER',
  'ESSAY',
  'MATCHING',
  'ORDERING',
  'PRACTICAL',
  'PROGRAMMING',
  'NUMERIC',
  'IMAGE_LABEL',
  'ORAL',
  'SPELLING',
];

const VALID_TYPE_SET = new Set<string>(STUDIO_QUESTION_TYPES);

export interface ExtractedExamDocumentResult {
  fileName: string;
  fileType: 'pdf' | 'docx' | 'txt' | 'image';
  extractionMethod: 'DETERMINISTIC' | 'GEMINI_OCR' | 'HYBRID_GEMINI';
  extractedTextPreview: string;
  instructions: string[];
  hasExplicitAnswerKey: boolean;
  questions: SecureExamQuestionRecord[];
  warnings: string[];
}

function decodeBase64Payload(base64Input: string): Buffer {
  const cleaned = String(base64Input ?? '')
    .trim()
    .replace(/^data:[^;]+;base64,/, '')
    .replace(/\s+/g, '');
  if (!cleaned) {
    throw new SecureExamHttpError(400, 'Uploaded file payload is empty.');
  }
  const buf = Buffer.from(cleaned, 'base64');
  if (!buf.length) {
    throw new SecureExamHttpError(400, 'Uploaded file payload could not be decoded.');
  }
  if (buf.length > MAX_EXAM_UPLOAD_BYTES) {
    throw new SecureExamHttpError(400, 'Uploaded file exceeds the 20 MB maximum limit.');
  }
  return buf;
}

function hasValidMagicBytes(buf: Buffer, ext: string): boolean {
  if (ext === 'pdf') {
    return buf.length >= 5 && buf.subarray(0, 5).toString('ascii') === '%PDF-';
  }
  if (ext === 'docx') {
    // ZIP/DOCX PK\x03\x04 signature
    return (
      buf.length >= 4 &&
      buf[0] === 0x50 &&
      buf[1] === 0x4b &&
      (buf[2] === 0x03 || buf[2] === 0x05 || buf[2] === 0x07) &&
      (buf[3] === 0x04 || buf[3] === 0x06 || buf[3] === 0x08)
    );
  }
  if (ext === 'png') {
    return (
      buf.length >= 8 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47
    );
  }
  if (ext === 'jpg' || ext === 'jpeg') {
    return buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (ext === 'txt') {
    // Ensure not binary executable / null bytes
    for (let i = 0; i < Math.min(buf.length, 4096); i++) {
      const b = buf[i];
      if (b === 0) return false;
    }
    return true;
  }
  return false;
}

function resolveFileExtension(fileName: string, mimeType?: string): 'pdf' | 'docx' | 'txt' | 'png' | 'jpg' {
  const lower = String(fileName ?? '').trim().toLowerCase();
  const extMatch = /\.([a-z0-9]+)$/.exec(lower);
  const ext = extMatch?.[1] ?? '';

  if (ext === 'pdf' || mimeType === 'application/pdf') {
    if (ext && ext !== 'pdf') throw new SecureExamHttpError(400, 'File extension does not match PDF MIME type.');
    return 'pdf';
  }
  if (
    ext === 'docx' ||
    mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    if (ext && ext !== 'docx') throw new SecureExamHttpError(400, 'File extension does not match DOCX MIME type.');
    return 'docx';
  }
  if (ext === 'txt' || mimeType === 'text/plain') {
    if (ext && ext !== 'txt') throw new SecureExamHttpError(400, 'File extension does not match TXT MIME type.');
    return 'txt';
  }
  if (ext === 'png' || mimeType === 'image/png') {
    if (ext && ext !== 'png') throw new SecureExamHttpError(400, 'File extension does not match PNG MIME type.');
    return 'png';
  }
  if (ext === 'jpg' || ext === 'jpeg' || mimeType === 'image/jpeg') {
    if (ext && ext !== 'jpg' && ext !== 'jpeg') {
      throw new SecureExamHttpError(400, 'File extension does not match JPEG MIME type.');
    }
    return 'jpg';
  }

  throw new SecureExamHttpError(
    400,
    'Unsupported file format. Accepted formats: .pdf, .docx, .txt, .png, .jpg/.jpeg (max 20 MB).'
  );
}

async function extractPdfText(buf: Buffer): Promise<string> {
  const PDFParseCtor = (
    pdfParseMod as unknown as {
      PDFParse?: new (opts: { data: Uint8Array | Buffer }) => {
        getText: () => Promise<{ text?: string } | string>;
        destroy?: () => Promise<void>;
      };
    }
  ).PDFParse;

  if (!PDFParseCtor) {
    throw new SecureExamHttpError(500, 'PDF text parser is unavailable on this server.');
  }

  const parser = new PDFParseCtor({ data: buf });
  try {
    const result = await parser.getText();
    const rawText = typeof result === 'string' ? result : String(result?.text ?? '');
    return rawText
      .replace(/--\s*\d+\s+of\s+\d+\s*--/gi, '')
      .replace(/\r\n/g, '\n')
      .trim();
  } finally {
    if (typeof parser.destroy === 'function') {
      await parser.destroy().catch(() => undefined);
    }
  }
}

async function extractDocxText(buf: Buffer): Promise<string> {
  const res = await mammoth.extractRawText({ buffer: buf });
  return String(res.value ?? '').replace(/\r\n/g, '\n').trim();
}

function parseExplicitAnswerKeyMap(answerSectionText: string): Map<number, string> {
  const map = new Map<number, string>();
  if (!answerSectionText.trim()) return map;

  const lines = answerSectionText.split('\n');
  let currentQNum: number | null = null;
  let buffer: string[] = [];

  const flush = () => {
    if (currentQNum !== null && buffer.length > 0) {
      const joined = buffer.join(' ').replace(/\s+/g, ' ').trim();
      if (joined) {
        map.set(currentQNum, joined);
      }
    }
    buffer = [];
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    const match = /^(?:Q(?:uestion)?\s*)?(\d{1,3})\s*[.):-]\s*(.*)$/i.exec(line);
    if (match) {
      flush();
      currentQNum = Number(match[1]);
      if (match[2]?.trim()) {
        buffer.push(match[2].trim());
      }
    } else if (currentQNum !== null) {
      buffer.push(line);
    }
  }
  flush();
  return map;
}

function detectExplicitTypeHint(line: string): SecureExamQuestionType | null {
  const bracketMatches = Array.from(line.matchAll(/\[([A-Za-z0-9_\s-]+)\]/g));
  for (const m of bracketMatches) {
    const token = m[1].trim().toUpperCase().replace(/[\s-]+/g, '_');
    if (VALID_TYPE_SET.has(token)) {
      return token as SecureExamQuestionType;
    }
    if (token === 'MCQ' || token === 'SINGLE') return 'SINGLE_CHOICE';
    if (token === 'MULTIPLE' || token === 'MULTI_SELECT' || token === 'MSQ') return 'MULTIPLE_CHOICE';
    if (token === 'TRUEFALSE' || token === 'T_F') return 'TRUE_FALSE';
    if (token === 'FILL_BLANK' || token === 'FILL_IN_BLANK' || token === 'CLOZE') return 'FILL_IN_THE_BLANK';
    if (token === 'CODE' || token === 'CODING') return 'PROGRAMMING';
    if (token === 'LAB') return 'PRACTICAL';
  }
  return null;
}

function stripTypeAndMarksTags(line: string): { cleanText: string; marks?: number; explicitType?: SecureExamQuestionType } {
  let cleanText = line;
  const explicitType = detectExplicitTypeHint(cleanText) ?? undefined;
  let marks: number | undefined;

  const marksMatch = /(?:\[|\()\s*(\d+(?:\.\d+)?)\s*(?:marks?|mks?|pts?|points?)\s*(?:\]|\))/i.exec(cleanText);
  if (marksMatch) {
    marks = Math.max(1, Math.round(Number(marksMatch[1])));
    cleanText = cleanText.replace(marksMatch[0], '');
  }

  for (const m of Array.from(cleanText.matchAll(/\[([A-Za-z0-9_\s-]+)\]/g))) {
    const token = m[1].trim().toUpperCase().replace(/[\s-]+/g, '_');
    if (
      VALID_TYPE_SET.has(token) ||
      ['MCQ', 'SINGLE', 'MULTIPLE', 'MULTI_SELECT', 'MSQ', 'TRUEFALSE', 'T_F', 'FILL_BLANK', 'FILL_IN_BLANK', 'CLOZE', 'CODE', 'CODING', 'LAB'].includes(token)
    ) {
      cleanText = cleanText.replace(m[0], '');
    }
  }

  return {
    cleanText: cleanText.replace(/\s+/g, ' ').trim(),
    marks,
    explicitType,
  };
}

function inferQuestionType(text: string, options: SecureExamOption[], explicitType?: SecureExamQuestionType): SecureExamQuestionType {
  if (explicitType) return explicitType;
  const lower = text.toLowerCase();

  if (options.length >= 2) {
    const optionTexts = options.map((o) => o.text.trim().toLowerCase());
    if (
      options.length === 2 &&
      optionTexts.includes('true') &&
      optionTexts.includes('false')
    ) {
      return 'TRUE_FALSE';
    }
    if (/\b(select all|choose all|multiple answers|tick all)\b/i.test(lower)) {
      return 'MULTIPLE_CHOICE';
    }
    return 'SINGLE_CHOICE';
  }

  if (/\b(true\s*\/\s*false|true or false)\b/i.test(lower)) return 'TRUE_FALSE';
  if (/_{3,}|\[\s*blank\s*\]|fill in the blank/i.test(lower)) return 'FILL_IN_THE_BLANK';
  if (/\b(match|column a|column b|pair the following)\b/i.test(lower)) return 'MATCHING';
  if (/\b(arrange in order|sequence the steps|order the following|chronological)\b/i.test(lower)) return 'ORDERING';
  if (/\b(practical|demonstrate|workshop|laboratory task|hands-on)\b/i.test(lower)) return 'PRACTICAL';
  if (/\b(write a program|function|algorithm|sql query|python|javascript|code|pseudocode)\b/i.test(lower)) return 'PROGRAMMING';
  if (/\b(calculate|compute|evaluate|solve for|find the value)\b/i.test(lower)) return 'NUMERIC';
  if (/\b(label the diagram|identify parts|image label|annotated diagram)\b/i.test(lower)) return 'IMAGE_LABEL';
  if (/\b(oral|viva|pronounce|speak|interview prompt)\b/i.test(lower)) return 'ORAL';
  if (/\b(spell|spelling|dictation)\b/i.test(lower)) return 'SPELLING';
  if (/\b(essay|discuss|critically evaluate|explain in detail|analyze thoroughly)\b/i.test(lower)) return 'ESSAY';
  return 'SHORT_ANSWER';
}

function applyExplicitAnswerFromKey(
  q: SecureExamQuestionRecord,
  rawKeyEntry: string | undefined
): SecureExamQuestionRecord {
  if (!rawKeyEntry || !rawKeyEntry.trim()) {
    // STRICT NON-FABRICATION RULE: Never invent or guess answers when absent from the explicit key.
    return {
      ...q,
      correctOptionIds: undefined,
      correctAnswer: '',
      acceptedAnswers: [],
      needsAnswerReview: true,
    };
  }

  const keyClean = rawKeyEntry.trim();
  if (q.options && q.options.length > 0) {
    // Look for letter codes like A, B or comma-separated A, C
    const letterTokens = keyClean
      .split(/[,;/&\s]+/)
      .map((s) => s.trim().replace(/[.)]/g, '').toUpperCase())
      .filter((s) => /^[A-Z]$/.test(s));

    const matchedIds: string[] = [];
    for (const token of letterTokens) {
      if (q.options.some((o) => o.id.toUpperCase() === token)) {
        matchedIds.push(token);
      }
    }
    // Also match option text directly if key gives text (e.g., True / False or option value)
    if (matchedIds.length === 0) {
      for (const opt of q.options) {
        if (opt.text.trim().toLowerCase() === keyClean.toLowerCase()) {
          matchedIds.push(opt.id);
        }
      }
    }

    if (matchedIds.length > 0) {
      return {
        ...q,
        correctOptionIds: matchedIds,
        correctAnswer: keyClean,
        acceptedAnswers: [keyClean],
        needsAnswerReview: false,
      };
    }
  }

  if (q.type === 'TRUE_FALSE') {
    const tfNorm = /^t(rue)?$/i.test(keyClean) ? 'A' : /^f(alse)?$/i.test(keyClean) ? 'B' : '';
    const tfOptions: SecureExamOption[] = q.options?.length
      ? q.options
      : [
          { id: 'A', text: 'True' },
          { id: 'B', text: 'False' },
        ];
    return {
      ...q,
      options: tfOptions,
      correctOptionIds: tfNorm ? [tfNorm] : undefined,
      correctAnswer: keyClean,
      acceptedAnswers: [keyClean],
      needsAnswerReview: !tfNorm,
    };
  }

  return {
    ...q,
    correctAnswer: keyClean,
    expectedAnswer: keyClean,
    acceptedAnswers: [keyClean],
    needsAnswerReview: false,
  };
}

export function parseStructuredExamText(rawText: string): {
  instructions: string[];
  questions: SecureExamQuestionRecord[];
  hasExplicitAnswerKey: boolean;
  warnings: string[];
} {
  const normalized = rawText.replace(/\r\n/g, '\n').trim();
  const warnings: string[] = [];

  if (!normalized) {
    return {
      instructions: [],
      questions: [],
      hasExplicitAnswerKey: false,
      warnings: ['No selectable text was found in the uploaded file.'],
    };
  }

  // Split out explicit ANSWER KEY / MARKING SCHEME section if present
  const keyHeaderMatch = /^\s*(?:ANSWER\s+KEY|MARKING\s+SCHEME|ANSWERS\s*&\s*MARKING\s+SCHEME|OFFICIAL\s+ANSWERS)\b.*$/im.exec(
    normalized
  );

  let questionBody = normalized;
  let answerKeyText = '';
  if (keyHeaderMatch && typeof keyHeaderMatch.index === 'number') {
    questionBody = normalized.slice(0, keyHeaderMatch.index).trim();
    answerKeyText = normalized.slice(keyHeaderMatch.index + keyHeaderMatch[0].length).trim();
  }

  const hasExplicitAnswerKey = Boolean(answerKeyText.trim());
  const answerKeyMap = parseExplicitAnswerKeyMap(answerKeyText);

  const lines = questionBody.split('\n');
  const instructions: string[] = [];
  const rawQuestions: {
    number: number;
    lines: string[];
    options: SecureExamOption[];
    marks?: number;
    explicitType?: SecureExamQuestionType;
  }[] = [];

  let inInstructionsBlock = false;
  let current: (typeof rawQuestions)[number] | null = null;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    if (/^instructions?\s*:?$/i.test(line)) {
      inInstructionsBlock = true;
      continue;
    }

    const qMatch = /^(?:Q(?:uestion)?\s*)?(\d{1,3})\s*[.):]\s+(.+)$/i.exec(line);
    if (qMatch) {
      inInstructionsBlock = false;
      if (current) {
        rawQuestions.push(current);
      }
      const parsed = stripTypeAndMarksTags(qMatch[2]);
      current = {
        number: Number(qMatch[1]),
        lines: parsed.cleanText ? [parsed.cleanText] : [],
        options: [],
        marks: parsed.marks,
        explicitType: parsed.explicitType,
      };
      continue;
    }

    if (inInstructionsBlock && !current) {
      instructions.push(line.replace(/^[-*•]\s*/, '').trim());
      continue;
    }

    if (!current) {
      // Capture header instructions lines starting with bullet before Q1
      if (/^[-*•]\s+/.test(line)) {
        instructions.push(line.replace(/^[-*•]\s*/, '').trim());
      }
      continue;
    }

    // Check option pattern: A. text | A) text | (A) text | [A] text
    const optMatch = /^(?:\(([A-Ha-h])\)|\[([A-Ha-h])\]|([A-Ha-h])[.)])\s+(.+)$/.exec(line);
    if (optMatch) {
      const optId = (optMatch[1] || optMatch[2] || optMatch[3]).toUpperCase();
      const optText = optMatch[4].trim();
      if (optText) {
        current.options.push({ id: optId, text: optText });
        continue;
      }
    }

    // Otherwise continuation line for question text (possibly carrying marks/type tag)
    const parsedCont = stripTypeAndMarksTags(line);
    if (parsedCont.marks && !current.marks) current.marks = parsedCont.marks;
    if (parsedCont.explicitType && !current.explicitType) current.explicitType = parsedCont.explicitType;
    if (parsedCont.cleanText) {
      current.lines.push(parsedCont.cleanText);
    }
  }

  if (current) {
    rawQuestions.push(current);
  }

  if (!hasExplicitAnswerKey) {
    warnings.push(
      'No explicit ANSWER KEY or MARKING SCHEME section was detected. Answers were left blank for lecturer entry (never fabricated).'
    );
  }

  const questions: SecureExamQuestionRecord[] = rawQuestions.map((item, idx) => {
    const qNumber = item.number || idx + 1;
    const text = item.lines.join(' ').replace(/\s+/g, ' ').trim();
    const inferredType = inferQuestionType(text, item.options, item.explicitType);

    let options: SecureExamOption[] | undefined = item.options.length > 0 ? item.options : undefined;
    if (inferredType === 'TRUE_FALSE' && !options) {
      options = [
        { id: 'A', text: 'True' },
        { id: 'B', text: 'False' },
      ];
    }

    const defaultMarks = item.marks ?? (inferredType === 'ESSAY' || inferredType === 'PRACTICAL' || inferredType === 'PROGRAMMING' ? 10 : 2);

    const base: SecureExamQuestionRecord = {
      id: `Q-${qNumber}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
      number: qNumber,
      type: inferredType,
      text,
      marks: defaultMarks,
      options,
    };

    const explicitAnswer = answerKeyMap.get(qNumber);
    return applyExplicitAnswerFromKey(base, explicitAnswer);
  });

  return {
    instructions,
    questions,
    hasExplicitAnswerKey,
    warnings,
  };
}

async function extractWithGeminiOcr(params: {
  fileName: string;
  mimeType: string;
  buffer?: Buffer;
  rawText?: string;
}): Promise<ExtractedExamDocumentResult> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new SecureExamHttpError(
      503,
      'GEMINI_API_KEY is not configured on the server. AI/OCR exam extraction requires a valid server-side GEMINI_API_KEY.'
    );
  }

  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });

  const prompt = [
    'You are extracting structured examination questions from an uploaded HIGHTECH COLLEGE examination paper.',
    'Extract instructions and every question with its question number, prompt text, question type, marks, and options (if multiple-choice or true/false).',
    `Allowed question types ONLY: ${STUDIO_QUESTION_TYPES.join(', ')}.`,
    'STRICT NON-FABRICATION RULE: ONLY extract answers if the document explicitly contains an ANSWER KEY or MARKING SCHEME.',
    'If an answer is NOT explicitly stated in an answer key or marking scheme inside the document, you MUST return empty correctOptionIds/correctAnswer and set hasExplicitAnswerKey=false for that question. NEVER guess, infer, or invent missing answers.',
  ].join('\n');

  const parts: Array<Record<string, unknown>> = [];
  if (params.buffer && (params.mimeType === 'application/pdf' || params.mimeType.startsWith('image/'))) {
    parts.push({
      inlineData: {
        mimeType: params.mimeType,
        data: params.buffer.toString('base64'),
      },
    });
  }
  if (params.rawText?.trim()) {
    parts.push({ text: `Extracted Document Text:\n${params.rawText.slice(0, 60000)}` });
  }
  parts.push({ text: prompt });

  let responseText = '';
  try {
    const response = await ai.models.generateContent({
      model: GEMINI_OCR_MODEL,
      contents: [{ role: 'user', parts }],
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            instructions: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            hasExplicitAnswerKey: { type: Type.BOOLEAN },
            extractedTextPreview: { type: Type.STRING },
            questions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  number: { type: Type.INTEGER },
                  type: { type: Type.STRING },
                  text: { type: Type.STRING },
                  marks: { type: Type.NUMBER },
                  options: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        id: { type: Type.STRING },
                        text: { type: Type.STRING },
                      },
                      required: ['id', 'text'],
                    },
                  },
                  explicitAnswerFromKey: { type: Type.STRING },
                  explicitOptionIds: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                },
                required: ['number', 'type', 'text', 'marks'],
              },
            },
          },
          required: ['questions', 'hasExplicitAnswerKey'],
        },
      },
    });
    responseText = String(response.text ?? '').trim();
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Gemini API extraction request failed.';
    throw new SecureExamHttpError(502, `AI exam extraction failed: ${msg}`);
  }

  if (!responseText) {
    throw new SecureExamHttpError(502, 'AI exam extraction returned an empty response.');
  }

  let parsed: {
    instructions?: string[];
    hasExplicitAnswerKey?: boolean;
    extractedTextPreview?: string;
    questions?: Array<{
      number: number;
      type: string;
      text: string;
      marks: number;
      options?: SecureExamOption[];
      explicitAnswerFromKey?: string;
      explicitOptionIds?: string[];
    }>;
  };

  try {
    parsed = JSON.parse(responseText);
  } catch {
    throw new SecureExamHttpError(502, 'AI exam extraction returned invalid JSON.');
  }

  const hasKey = Boolean(parsed.hasExplicitAnswerKey);
  const questions: SecureExamQuestionRecord[] = (parsed.questions ?? []).map((item, idx) => {
    const qType = VALID_TYPE_SET.has(String(item.type).toUpperCase())
      ? (String(item.type).toUpperCase() as SecureExamQuestionType)
      : 'SHORT_ANSWER';
    const explicitAns = hasKey ? String(item.explicitAnswerFromKey ?? '').trim() : '';
    const explicitOptIds =
      hasKey && Array.isArray(item.explicitOptionIds) && item.explicitOptionIds.length > 0
        ? item.explicitOptionIds.map((id) => String(id).trim().toUpperCase()).filter(Boolean)
        : undefined;

    const needsReview = !hasKey || (!explicitAns && !explicitOptIds?.length);
    return {
      id: `Q-${item.number || idx + 1}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`,
      number: item.number || idx + 1,
      type: qType,
      text: String(item.text ?? '').trim(),
      marks: Math.max(1, Number(item.marks) || 2),
      options: Array.isArray(item.options) && item.options.length > 0 ? item.options : undefined,
      correctOptionIds: needsReview ? undefined : explicitOptIds,
      correctAnswer: needsReview ? '' : explicitAns,
      expectedAnswer: needsReview ? '' : explicitAns || undefined,
      acceptedAnswers: needsReview ? [] : explicitAns ? [explicitAns] : [],
      needsAnswerReview: needsReview,
    };
  });

  const warnings: string[] = [];
  if (!hasKey || questions.some((q) => q.needsAnswerReview)) {
    warnings.push(
      'One or more questions had no explicit marking key in the document and require lecturer answer verification before publishing.'
    );
  }

  return {
    fileName: params.fileName,
    fileType: params.mimeType.startsWith('image/') ? 'image' : 'pdf',
    extractionMethod: 'GEMINI_OCR',
    extractedTextPreview: String(parsed.extractedTextPreview ?? params.rawText ?? '').slice(0, 1500),
    instructions: Array.isArray(parsed.instructions) ? parsed.instructions : [],
    hasExplicitAnswerKey: hasKey,
    questions,
    warnings,
  };
}

export async function parseExamDocumentUpload(input: {
  fileName: string;
  mimeType?: string;
  base64Content: string;
  useAi?: boolean;
}): Promise<ExtractedExamDocumentResult> {
  const fileName = String(input.fileName ?? '').trim();
  if (!fileName) {
    throw new SecureExamHttpError(400, 'fileName is required.');
  }

  const ext = resolveFileExtension(fileName, input.mimeType);
  const buffer = decodeBase64Payload(input.base64Content);

  if (!hasValidMagicBytes(buffer, ext)) {
    throw new SecureExamHttpError(
      400,
      `Uploaded file failed binary signature verification for .${ext.toUpperCase()} format.`
    );
  }

  // Image files (.png, .jpg) require Gemini OCR on server
  if (ext === 'png' || ext === 'jpg') {
    const mime = ext === 'png' ? 'image/png' : 'image/jpeg';
    return extractWithGeminiOcr({
      fileName,
      mimeType: mime,
      buffer,
    });
  }

  let extractedText = '';
  if (ext === 'pdf') {
    extractedText = await extractPdfText(buffer);
  } else if (ext === 'docx') {
    extractedText = await extractDocxText(buffer);
  } else {
    extractedText = buffer.toString('utf8').replace(/\r\n/g, '\n').trim();
  }

  if (input.useAi) {
    return extractWithGeminiOcr({
      fileName,
      mimeType: ext === 'pdf' ? 'application/pdf' : 'text/plain',
      buffer: ext === 'pdf' ? buffer : undefined,
      rawText: extractedText,
    });
  }

  const parsed = parseStructuredExamText(extractedText);
  return {
    fileName,
    fileType: ext,
    extractionMethod: 'DETERMINISTIC',
    extractedTextPreview: extractedText.slice(0, 1500),
    instructions: parsed.instructions,
    hasExplicitAnswerKey: parsed.hasExplicitAnswerKey,
    questions: parsed.questions,
    warnings: parsed.warnings,
  };
}
