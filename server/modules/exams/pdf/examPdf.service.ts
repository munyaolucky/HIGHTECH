import { jsPDF } from 'jspdf';
import crypto from 'node:crypto';
import { getDb, saveDb } from '../../../data/store.ts';
import { SecureExamHttpError } from '../secure/secureExam.service.ts';
import type {
  SecureExamAnswerRecord,
  SecureExamDefinitionRecord,
  SecureExamQuestionRecord,
  SecureExamSessionRecord,
} from '../secure/secureExam.types.ts';

/**
 * Examination PDF service.
 *
 * This service is deliberately read-only with respect to exam submissions,
 * answers, marks and result decisions. The only mutation it performs is the
 * append-only audit record documenting a generated/downloaded document.
 */
export type ExamPdfKind =
  | 'QUESTION_PAPER'
  | 'MARKED_ANSWER_PAPER'
  | 'ANSWER_KEY'
  | 'MARKING_REPORT'
  | 'EXAMINATION_PACK';

export interface ExamPdfActor {
  id: string;
  name: string;
  role: string;
}

export interface ExamPdfOptions {
  includeCandidateIdentity?: boolean;
  includeExplanations?: boolean;
  includeMarkerDetails?: boolean;
  watermark?: string;
  allowDraft?: boolean;
}

interface PdfQuestionResult {
  question: SecureExamQuestionRecord;
  answer?: SecureExamAnswerRecord;
  correct: boolean | null;
  awarded: number | null;
  feedback?: string;
  expectedAnswer?: string;
}

interface PdfResultDecision {
  status: string;
  finalScore: number;
  maxScore: number;
  passed: boolean;
  approvedByName?: string | null;
  releasedByName?: string | null;
  releasedAt?: Date | string | null;
  markingSubmissionId?: string;
}

const COLORS = {
  navy: [24, 48, 82] as [number, number, number],
  blue: [36, 91, 145] as [number, number, number],
  green: [25, 128, 75] as [number, number, number],
  red: [180, 45, 45] as [number, number, number],
  amber: [170, 112, 20] as [number, number, number],
  grey: [95, 102, 110] as [number, number, number],
  light: [239, 243, 247] as [number, number, number],
  black: [25, 25, 25] as [number, number, number],
};

const MAX_TEXT_WIDTH = 178;
const PAGE_LEFT = 16;
const PAGE_RIGHT = 194;
const PAGE_BOTTOM = 278;

function safeText(value: unknown, fallback = ''): string {
  if (value === null || value === undefined) return fallback;
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) return value.map((item) => safeText(item)).join(', ');
  try {
    return JSON.stringify(value);
  } catch {
    return fallback;
  }
}

function normalizeAnswer(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((part) => safeText(part).trim()).filter(Boolean);
  const text = safeText(value).trim();
  return text ? [text] : [];
}

function findAnswer(
  answers: SecureExamAnswerRecord[],
  questionId: string
): SecureExamAnswerRecord | undefined {
  return answers.find((answer) => answer.questionId === questionId);
}

function formatDate(value?: string | Date | null): string {
  if (!value) return 'Not recorded';
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return safeText(value);
  return new Intl.DateTimeFormat('en-KE', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Africa/Nairobi',
  }).format(date);
}

function formatMarks(value: number | null | undefined, maximum: number): string {
  return value === null || value === undefined ? `N/A / ${maximum}` : `${value} / ${maximum}`;
}

function percent(score: number, maximum: number): number {
  if (!maximum) return 0;
  return Math.round((score / maximum) * 10000) / 100;
}

export function answerMatches(question: SecureExamQuestionRecord, answer?: SecureExamAnswerRecord): boolean | null {
  if (question.correctOptionIds?.length) {
    if (!answer) return false;
    const selected = normalizeAnswer(answer.value).sort();
    const expected = [...question.correctOptionIds].sort();
    return selected.length === expected.length && selected.every((item, index) => item === expected[index]);
  }
  if (
    question.type === 'FILL_IN_THE_BLANK' ||
    question.type === 'SPELLING' ||
    question.type === 'NUMERIC'
  ) {
    if (!answer) return false;
    const rawStr = safeText(answer.value).trim();
    if (!rawStr) return false;
    if (question.type === 'NUMERIC') {
      const expectedNum = Number(question.correctAnswer ?? question.expectedAnswer);
      const gotNum = Number(rawStr);
      if (!Number.isNaN(expectedNum) && !Number.isNaN(gotNum)) {
        return Math.abs(expectedNum - gotNum) < 1e-4;
      }
      return null;
    }
    const pool = [
      ...(question.acceptedAnswers ?? []),
      ...(typeof question.correctAnswer === 'string' ? [question.correctAnswer] : []),
      ...(typeof question.expectedAnswer === 'string' ? [question.expectedAnswer] : []),
    ]
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    if (pool.length === 0) return null;
    return pool.includes(rawStr.toLowerCase());
  }
  return null;
}

function expectedAnswer(question: SecureExamQuestionRecord): string {
  const ids = question.correctOptionIds ?? [];
  if (ids.length && question.options?.length) {
    return question.options
      .filter((option) => ids.includes(option.id))
      .map((option) => `${option.id}. ${option.text}`)
      .join('; ');
  }
  const raw = question as SecureExamQuestionRecord & {
    correctAnswer?: unknown;
    expectedAnswer?: unknown;
    answerKey?: unknown;
    explanation?: unknown;
  };
  const explicit = raw.correctAnswer ?? raw.expectedAnswer ?? raw.answerKey ?? raw.acceptedAnswers;
  const resolved = safeText(explicit, '').trim();
  if (resolved) return resolved;
  return question.needsAnswerReview
    ? 'Pending lecturer marking scheme verification (not supplied in source key).'
    : 'Refer to approved marking scheme.';
}

function addText(
  doc: jsPDF,
  text: string,
  x: number,
  y: number,
  width = MAX_TEXT_WIDTH,
  lineHeight = 5
): number {
  const lines = doc.splitTextToSize(text || ' ', width) as string[];
  doc.text(lines, x, y);
  return y + Math.max(1, lines.length) * lineHeight;
}

function ensureSpace(doc: jsPDF, y: number, needed = 12): number {
  if (y + needed <= PAGE_BOTTOM) return y;
  doc.addPage();
  return drawPageHeader(doc, true);
}

function drawPageHeader(doc: jsPDF, continuation = false): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  doc.setFillColor(...COLORS.navy);
  doc.rect(0, 0, pageWidth, 25, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('HI-TECH COLLEGE', PAGE_LEFT, 11);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text('KITENGELA CAMPUS  |  EXAMINATION SERVICES', PAGE_LEFT, 17);
  if (continuation) {
    doc.text('CONTINUED', PAGE_RIGHT, 17, { align: 'right' });
  }
  doc.setTextColor(...COLORS.black);
  return 34;
}

function drawFooter(doc: jsPDF, documentCode: string): void {
  const count = doc.getNumberOfPages();
  for (let page = 1; page <= count; page += 1) {
    doc.setPage(page);
    const height = doc.internal.pageSize.getHeight();
    const width = doc.internal.pageSize.getWidth();
    doc.setDrawColor(190, 196, 203);
    doc.line(PAGE_LEFT, height - 13, PAGE_RIGHT, height - 13);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(...COLORS.grey);
    doc.text(`HI-TECH COLLEGE  |  ${documentCode}`, PAGE_LEFT, height - 8);
    doc.text(`Page ${page} of ${count}`, width - PAGE_LEFT, height - 8, { align: 'right' });
  }
}

function drawWatermark(doc: jsPDF, text: string): void {
  if (!text.trim()) return;
  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page += 1) {
    doc.setPage(page);
    doc.setTextColor(232, 235, 238);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(34);
    doc.text(text.toUpperCase(), 105, 155, { align: 'center', angle: 35 });
  }
}

function drawSectionTitle(doc: jsPDF, title: string, y: number): number {
  doc.setFillColor(...COLORS.light);
  doc.roundedRect(PAGE_LEFT, y - 5, MAX_TEXT_WIDTH, 9, 1.5, 1.5, 'F');
  doc.setTextColor(...COLORS.navy);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(title.toUpperCase(), PAGE_LEFT + 3, y + 1);
  doc.setTextColor(...COLORS.black);
  return y + 10;
}

function drawKeyValue(doc: jsPDF, label: string, value: string, y: number): number {
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text(`${label}:`, PAGE_LEFT, y);
  doc.setFont('helvetica', 'normal');
  return addText(doc, value || '-', PAGE_LEFT + 37, y, MAX_TEXT_WIDTH - 37, 4.5);
}

function drawQuestion(
  doc: jsPDF,
  question: SecureExamQuestionRecord,
  y: number,
  mode: 'QUESTION' | 'KEY' | 'MARKED',
  result?: PdfQuestionResult,
  options: ExamPdfOptions = {}
): number {
  y = ensureSpace(doc, y, 20);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...COLORS.navy);
  doc.text(`QUESTION ${question.number}`, PAGE_LEFT, y);
  doc.text(`[${question.marks} MARKS]`, PAGE_RIGHT, y, { align: 'right' });
  y += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...COLORS.black);
  y = addText(doc, question.text, PAGE_LEFT, y, MAX_TEXT_WIDTH, 4.8);
  const extended = question as SecureExamQuestionRecord & {
    passage?: string; caseStudy?: string; mediaCaption?: string; language?: string;
    codeLanguage?: string; matchingPairs?: { left: string; right: string }[];
    subQuestions?: { id: string; text: string; marks?: number }[];
  };
  if (extended.passage || extended.caseStudy) {
    const context = extended.passage ?? extended.caseStudy ?? '';
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8);
    y = addText(doc, `READING / CASE STUDY: ${context}`, PAGE_LEFT + 2, y + 1, MAX_TEXT_WIDTH - 4, 4.3);
    doc.setFont('helvetica', 'normal');
  }
  if (extended.mediaCaption) {
    y = addText(doc, `MEDIA / DIAGRAM REFERENCE: ${extended.mediaCaption}`, PAGE_LEFT + 2, y + 1, MAX_TEXT_WIDTH - 4, 4.3);
  }
  if (extended.language || extended.codeLanguage) {
    y = addText(doc, `RESPONSE LANGUAGE: ${extended.language ?? extended.codeLanguage}`, PAGE_LEFT + 2, y + 1, MAX_TEXT_WIDTH - 4, 4.3);
  }
  if (extended.matchingPairs?.length) {
    y = addText(doc, 'MATCHING ITEMS:', PAGE_LEFT + 2, y + 1, MAX_TEXT_WIDTH - 4, 4.3);
    extended.matchingPairs.forEach((pair, index) => {
      y = addText(doc, `${index + 1}. ${pair.left}  =>  ${pair.right}`, PAGE_LEFT + 5, y, MAX_TEXT_WIDTH - 8, 4.3);
    });
  }
  if (extended.subQuestions?.length) {
    extended.subQuestions.forEach((part, index) => {
      y = addText(doc, `${String.fromCharCode(97 + index)}. ${part.text}${part.marks ? ` [${part.marks} marks]` : ''}`, PAGE_LEFT + 4, y + 1, MAX_TEXT_WIDTH - 8, 4.3);
    });
  }
  if (question.instruction) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(8);
    y = addText(doc, question.instruction, PAGE_LEFT + 3, y + 1, MAX_TEXT_WIDTH - 3, 4.2);
    doc.setFont('helvetica', 'normal');
  }
  const type = safeText(question.type).replaceAll('_', ' ').toLowerCase();
  doc.setFontSize(7.5);
  doc.setTextColor(...COLORS.grey);
  y = addText(doc, `Question format: ${type}`, PAGE_LEFT, y + 1, MAX_TEXT_WIDTH, 3.8);
  doc.setTextColor(...COLORS.black);

  if (question.options?.length) {
    question.options.forEach((option, index) => {
      y = ensureSpace(doc, y, 7);
      const prefix = String.fromCharCode(65 + (index % 26));
      const selected = result?.answer ? normalizeAnswer(result.answer.value).includes(option.id) : false;
      const correct = question.correctOptionIds?.includes(option.id) ?? false;
      const mark = mode === 'MARKED' ? (correct ? ' [CORRECT OPTION]' : '') : '';
      const response = mode === 'MARKED' && selected ? '  <-- CANDIDATE SELECTED' : '';
      y = addText(doc, `${prefix}. ${option.text}${mark}${response}`, PAGE_LEFT + 5, y, MAX_TEXT_WIDTH - 8, 4.4);
    });
  }

  if (mode === 'QUESTION') {
    const questionType = safeText(question.type).toUpperCase();
    const responseLines = questionType.includes('LONG') || questionType.includes('ESSAY') || questionType.includes('PRACTICAL') ? 6 : 2;
    y = ensureSpace(doc, y, responseLines * 7 + 4);
    doc.setDrawColor(195, 200, 205);
    for (let line = 0; line < responseLines; line += 1) {
      y += 7;
      doc.line(PAGE_LEFT + 3, y, PAGE_RIGHT - 3, y);
    }
  }

  if (mode === 'KEY') {
    y = ensureSpace(doc, y, 12);
    doc.setTextColor(...COLORS.green);
    doc.setFont('helvetica', 'bold');
    y = addText(doc, `APPROVED ANSWER: ${expectedAnswer(question)}`, PAGE_LEFT + 3, y + 2, MAX_TEXT_WIDTH - 6, 4.5);
    doc.setTextColor(...COLORS.black);
  }

  if (mode === 'MARKED' && result) {
    y = ensureSpace(doc, y, 24);
    const answer = result.answer ? normalizeAnswer(result.answer.value).join(', ') : 'No answer submitted';
    if (result.correct === true || result.correct === false) {
      const statusColor = result.correct ? COLORS.green : COLORS.red;
      const markerX = PAGE_LEFT + 5;
      const markerY = y + 3;
      doc.setDrawColor(...statusColor);
      doc.setLineWidth(0.8);
      doc.circle(markerX, markerY, 2.1, 'S');
      if (result.correct) {
        doc.line(markerX - 1.1, markerY, markerX - 0.2, markerY + 1);
        doc.line(markerX - 0.2, markerY + 1, markerX + 1.4, markerY - 1.2);
      } else {
        doc.line(markerX - 1.1, markerY - 1.1, markerX + 1.1, markerY + 1.1);
        doc.line(markerX - 1.1, markerY + 1.1, markerX + 1.1, markerY - 1.1);
      }
      doc.setLineWidth(0.2);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(...statusColor);
      doc.text(result.correct ? 'CORRECT' : 'INCORRECT', markerX + 5, markerY + 1);
      y += 5;
    } else {
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...COLORS.amber);
      y = addText(doc, 'MANUAL MARKING', PAGE_LEFT + 3, y + 2, MAX_TEXT_WIDTH - 6, 4.5);
    }
    doc.setTextColor(...COLORS.black);
    doc.setFont('helvetica', 'normal');
    y = addText(doc, `CANDIDATE RESPONSE: ${answer}`, PAGE_LEFT + 3, y + 1, MAX_TEXT_WIDTH - 6, 4.5);
    if (result.correct === false || result.correct === null) {
      y = addText(doc, `EXPECTED ANSWER / MARKING GUIDANCE: ${result.expectedAnswer ?? expectedAnswer(question)}`, PAGE_LEFT + 3, y + 1, MAX_TEXT_WIDTH - 6, 4.5);
    }
    y = addText(doc, `MARKS AWARDED: ${formatMarks(result.awarded, question.marks)}`, PAGE_LEFT + 3, y + 1, MAX_TEXT_WIDTH - 6, 4.5);
    if (result.feedback) y = addText(doc, `EXAMINER FEEDBACK: ${result.feedback}`, PAGE_LEFT + 3, y + 1, MAX_TEXT_WIDTH - 6, 4.5);
    if (options.includeExplanations) {
      const explanation = safeText((question as SecureExamQuestionRecord & { explanation?: string }).explanation);
      if (explanation) y = addText(doc, `EXPLANATION: ${explanation}`, PAGE_LEFT + 3, y + 1, MAX_TEXT_WIDTH - 6, 4.5);
    }
  }
  return y + 8;
}

function getCertificationMarkingState(): {
  markingSubmissions: any[];
  examMarkingRecords: any[];
  examMarkingRubrics: any[];
  examModerationRecords: any[];
  examResultDecisions: any[];
} {
  const db = getDb();
  const state = (db.certificationState ?? {}) as unknown as Record<string, any>;
  return {
    markingSubmissions: Array.isArray(state.markingSubmissions) ? state.markingSubmissions : [],
    examMarkingRecords: Array.isArray(state.examMarkingRecords) ? state.examMarkingRecords : [],
    examMarkingRubrics: Array.isArray(state.examMarkingRubrics) ? state.examMarkingRubrics : [],
    examModerationRecords: Array.isArray(state.examModerationRecords) ? state.examModerationRecords : [],
    examResultDecisions: Array.isArray(state.examResultDecisions) ? state.examResultDecisions : [],
  };
}

function findMatchingSubmissions(exam: SecureExamDefinitionRecord, registrationNumber: string): any[] {
  const state = getCertificationMarkingState();
  const candidates = state.markingSubmissions.filter((submission: any) => submission.studentRegNo === registrationNumber);
  const exact = candidates.filter((submission: any) => submission.examId === exam.id);
  if (exact.length) return exact;
  const unitMatches = candidates.filter((submission: any) => submission.moduleCode === exam.unitCode || submission.moduleCode === exam.code);
  const titleMatches = unitMatches.filter((submission: any) => submission.examTitle === exam.title);
  return titleMatches.length ? titleMatches : unitMatches;
}

function getResultDecision(examId: string, registrationNumber: string): PdfResultDecision | undefined {
  const exam = findExam(examId);
  const state = getCertificationMarkingState();
  const submissions = findMatchingSubmissions(exam, registrationNumber);
  const submissionIds = new Set(submissions.map((submission: any) => submission.id));
  const decisions = state.examResultDecisions.filter((item: any) => submissionIds.has(item.markingSubmissionId));
  return decisions.sort((a: any, b: any) => {
    const priority = (status: string) => status === 'RELEASED' ? 3 : status === 'APPROVED' ? 2 : status === 'WITHHELD' ? 1 : 0;
    return priority(b.status) - priority(a.status);
  })[0] as PdfResultDecision | undefined;
}

function getMarkingRecord(exam: SecureExamDefinitionRecord, registrationNumber: string): any | undefined {
  const state = getCertificationMarkingState();
  const submissions = findMatchingSubmissions(exam, registrationNumber);
  const submissionIds = new Set(submissions.map((submission: any) => submission.id));
  const records = state.examMarkingRecords.filter((item: any) => submissionIds.has(item.markingSubmissionId));
  return records.find((item: any) => item.round === 'FINAL' && item.status === 'APPROVED')
    ?? records.find((item: any) => item.status === 'APPROVED')
    ?? records.find((item: any) => item.round === 'SECOND')
    ?? records.find((item: any) => item.round === 'FIRST');
}

function auditPdf(actor: ExamPdfActor, kind: ExamPdfKind, examId: string, sessionId?: string): void {
  const db = getDb() as unknown as Record<string, any>;
  db.secureExamAuditLogs ??= [];
  db.secureExamAuditLogs.unshift({
    id: `PDF-${crypto.randomBytes(5).toString('hex').toUpperCase()}`,
    sessionId,
    examId,
    actorId: actor.id,
    actorName: actor.name,
    action: 'EXAMINATION_PDF_GENERATED',
    detail: `${kind} generated by ${actor.role}.`,
    timestampIso: new Date().toISOString(),
  });
  db.secureExamAuditLogs.length = Math.min(db.secureExamAuditLogs.length, 500);
  saveDb(db as any);
}

function findExam(examId: string): SecureExamDefinitionRecord {
  const db = getDb();
  const exam = db.secureExamDefinitions.find((item) => item.id === examId);
  if (!exam) throw new SecureExamHttpError(404, 'Examination not found.');
  return exam;
}

function findSession(sessionId: string): SecureExamSessionRecord {
  const db = getDb();
  const session = db.secureExamSessions.find((item) => item.id === sessionId);
  if (!session) throw new SecureExamHttpError(404, 'Examination session not found.');
  return session;
}

function createDocument(title: string, exam: SecureExamDefinitionRecord, code: string): jsPDF {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
  let y = drawPageHeader(doc);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(...COLORS.navy);
  y = addText(doc, title, PAGE_LEFT, y, MAX_TEXT_WIDTH, 7);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...COLORS.black);
  y = drawKeyValue(doc, 'Examination', exam.title, y + 2);
  y = drawKeyValue(doc, 'Paper code', exam.code || code, y);
  y = drawKeyValue(doc, 'Subject / Unit', `${exam.subject} / ${exam.unitCode}`, y);
  y = drawKeyValue(doc, 'Duration', `${exam.durationMinutes} minutes`, y);
  y = drawKeyValue(doc, 'Maximum marks', String(exam.totalMarks), y);
  y = drawKeyValue(doc, 'Examination window', `${formatDate(exam.startsAt)} to ${formatDate(exam.endsAt)}`, y);
  return doc;
}

function addInstructions(doc: jsPDF, instructions: string[], y: number): number {
  if (!instructions.length) return y;
  y = drawSectionTitle(doc, 'Candidate instructions', y + 3);
  instructions.forEach((instruction, index) => {
    y = ensureSpace(doc, y, 8);
    y = addText(doc, `${index + 1}. ${instruction}`, PAGE_LEFT + 2, y, MAX_TEXT_WIDTH - 4, 4.5);
  });
  return y + 4;
}

function buildQuestionPaper(exam: SecureExamDefinitionRecord, actor: ExamPdfActor, options: ExamPdfOptions): Uint8Array {
  const doc = createDocument('QUESTION PAPER', exam, exam.code);
  let y = 83;
  y = addInstructions(doc, exam.instructions ?? [], y);
  y = drawSectionTitle(doc, 'Examination questions', y + 3);
  doc.setFontSize(8);
  y = addText(doc, 'Answer ALL questions unless otherwise instructed. Show all working where applicable.', PAGE_LEFT, y, MAX_TEXT_WIDTH, 4.5);
  exam.questions.forEach((question) => {
    y = drawQuestion(doc, question, y + 3, 'QUESTION', undefined, options);
  });
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  y = ensureSpace(doc, y, 12);
  doc.text('END OF QUESTION PAPER', 105, y + 2, { align: 'center' });
  if (options.watermark) drawWatermark(doc, options.watermark);
  drawFooter(doc, `QUESTION PAPER ${exam.code}`);
  auditPdf(actor, 'QUESTION_PAPER', exam.id);
  return new Uint8Array(doc.output('arraybuffer'));
}

function buildAnswerKey(exam: SecureExamDefinitionRecord, actor: ExamPdfActor): Uint8Array {
  const doc = createDocument('CONFIDENTIAL - ANSWER KEY', exam, exam.code);
  let y = drawSectionTitle(doc, 'Restricted marking reference', 83);
  y = addText(doc, 'CONFIDENTIAL. Distribution is limited to authorised examination and marking personnel.', PAGE_LEFT, y, MAX_TEXT_WIDTH, 4.5);
  exam.questions.forEach((question) => {
    y = drawQuestion(doc, question, y + 3, 'KEY');
  });
  drawWatermark(doc, 'CONFIDENTIAL');
  drawFooter(doc, `ANSWER KEY ${exam.code}`);
  auditPdf(actor, 'ANSWER_KEY', exam.id);
  return new Uint8Array(doc.output('arraybuffer'));
}

function buildMarkedPaper(
  exam: SecureExamDefinitionRecord,
  session: SecureExamSessionRecord,
  actor: ExamPdfActor,
  options: ExamPdfOptions,
  requireReleased = true
): Uint8Array {
  const decision = getResultDecision(exam.id, session.studentRegNo);
  if (requireReleased && (!decision || decision.status !== 'RELEASED')) {
    throw new SecureExamHttpError(403, 'Marked answer paper is available only after the final result has been released.');
  }
  if (!requireReleased && (!decision || !['APPROVED', 'RELEASED'].includes(decision.status))) {
    throw new SecureExamHttpError(403, 'Staff marked-paper export requires an approved final result decision.');
  }
  if (!decision) {
    throw new SecureExamHttpError(403, 'No approved result decision is available for this candidate.');
  }
  const marking = getMarkingRecord(exam, session.studentRegNo);
  const markingState = getCertificationMarkingState();
  const criterionScores = Array.isArray(marking?.criterionScores) ? marking.criterionScores : [];
  const results: PdfQuestionResult[] = exam.questions.map((question) => {
    const answer = findAnswer(session.answers ?? [], question.id);
    const rubric = markingState.examMarkingRubrics.find((item: any) =>
      item.questionId === question.id &&
      (item.examId === exam.id || item.examId === exam.unitCode || item.examId === exam.code)
    );
    const rubricCriterionIds = new Set((rubric?.criteria ?? []).map((criterion: any) => criterion.id));
    const questionCriteria = rubricCriterionIds.size
      ? criterionScores.filter((entry: any) => rubricCriterionIds.has(entry.criterionId))
      : [];
    const correct = answerMatches(question, answer);
    const manualAward = questionCriteria.length
      ? questionCriteria.reduce((sum: number, entry: any) => sum + (Number(entry.score) || 0), 0)
      : null;
    const awarded = manualAward !== null
      ? manualAward
      : correct === true ? question.marks : correct === false ? 0 : null;
    const feedback = questionCriteria.map((entry: any) => safeText(entry.comment)).filter(Boolean).join(' ');
    return {
      question,
      answer,
      correct,
      awarded,
      feedback: feedback || '',
      expectedAnswer: expectedAnswer(question),
    };
  });
  const doc = createDocument('MARKED ANSWER PAPER', exam, exam.code);
  let y = drawSectionTitle(doc, 'Candidate and result details', 83);
  y = drawKeyValue(doc, 'Candidate', session.studentName, y);
  y = drawKeyValue(doc, 'Registration no.', session.studentRegNo, y);
  y = drawKeyValue(doc, 'Attempt', String(session.attemptNumber), y);
  y = drawKeyValue(doc, 'Submitted', formatDate(session.submittedAt), y);
  y = drawKeyValue(doc, 'Final result', `${decision.finalScore} / ${decision.maxScore} (${percent(decision.finalScore, decision.maxScore)}%)`, y);
  y = drawKeyValue(doc, 'Outcome', decision.passed ? 'PASS' : 'NOT PASSED', y);
  y = drawKeyValue(doc, 'Result status', decision.status, y);
  y = drawKeyValue(doc, 'Released at', formatDate(decision.releasedAt), y);
  if (options.includeMarkerDetails) {
    y = drawKeyValue(doc, 'Marker', safeText(marking?.markerName, 'Not recorded'), y);
    y = drawKeyValue(doc, 'Approved by', safeText(decision.approvedByName, 'Not recorded'), y);
  }
  y = drawSectionTitle(doc, 'Marked questions and feedback', y + 4);
  results.forEach((result) => {
    y = drawQuestion(doc, result.question, y + 3, 'MARKED', result, options);
  });
  if (marking?.feedback) {
    y = ensureSpace(doc, y, 15);
    y = drawSectionTitle(doc, 'Overall examiner feedback', y + 3);
    y = addText(doc, safeText(marking.feedback), PAGE_LEFT, y, MAX_TEXT_WIDTH, 4.5);
  }
  drawFooter(doc, `MARKED PAPER ${exam.code}`);
  auditPdf(actor, 'MARKED_ANSWER_PAPER', exam.id, session.id);
  return new Uint8Array(doc.output('arraybuffer'));
}

function buildMarkingReport(exam: SecureExamDefinitionRecord, actor: ExamPdfActor): Uint8Array {
  const db = getDb();
  const sessions: SecureExamSessionRecord[] = db.secureExamSessions.filter((item: SecureExamSessionRecord) => item.examId === exam.id);
  const markingState = getCertificationMarkingState();
  const exactSubmissions = markingState.markingSubmissions.filter((submission: any) => submission.examId === exam.id);
  const unitMatches = markingState.markingSubmissions.filter((submission: any) => submission.moduleCode === exam.unitCode || submission.moduleCode === exam.code);
  const titleMatches = unitMatches.filter((submission: any) => submission.examTitle === exam.title);
  const submissions = exactSubmissions.length ? exactSubmissions : titleMatches.length ? titleMatches : unitMatches;
  const submissionIds = new Set(submissions.map((submission: any) => submission.id));
  const records: any[] = markingState.examMarkingRecords.filter((item: any) => submissionIds.has(item.markingSubmissionId));
  const decisions: PdfResultDecision[] = markingState.examResultDecisions.filter((item: any) => submissionIds.has(item.markingSubmissionId));
  const doc = createDocument('EXAMINER MARKING & RESULTS REPORT', exam, exam.code);
  let y = drawSectionTitle(doc, 'Cohort summary', 83);
  const submitted = sessions.filter((item) => item.status === 'SUBMITTED').length;
  const released = decisions.filter((item) => item.status === 'RELEASED').length;
  const passed = decisions.filter((item) => item.status === 'RELEASED' && item.passed).length;
  const approvedMarks = records.filter((item) => item.status === 'APPROVED');
  const releasedDecisions = decisions.filter((item) => item.status === 'RELEASED');
  const average = releasedDecisions.length ? releasedDecisions.reduce((sum, item) => sum + item.finalScore, 0) / releasedDecisions.length : 0;
  const summary = [
    ['Candidates / sessions', String(sessions.length)],
    ['Submitted sessions', String(submitted)],
    ['Marking records', String(records.length)],
    ['Approved marking records', String(approvedMarks.length)],
    ['Results released', String(released)],
    ['Passes among released', String(passed)],
    ['Average released score', releasedDecisions.length ? average.toFixed(2) : 'Not available'],
  ];
  summary.forEach(([label, value]) => { y = drawKeyValue(doc, label, value, y); });
  y = drawSectionTitle(doc, 'Candidate results', y + 5);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.text('REGISTRATION', PAGE_LEFT, y);
  doc.text('SCORE', 118, y);
  doc.text('STATUS', PAGE_RIGHT, y, { align: 'right' });
  y += 5;
  doc.setFont('helvetica', 'normal');
  decisions.forEach((decision) => {
    y = ensureSpace(doc, y, 8);
    doc.text(safeText((decision as any).studentRegNo), PAGE_LEFT, y);
    doc.text(`${decision.finalScore}/${decision.maxScore}`, 118, y);
    doc.text(decision.status, PAGE_RIGHT, y, { align: 'right' });
    y += 5;
  });
  y = drawSectionTitle(doc, 'Marker activity', y + 4);
  records.forEach((record) => {
    y = ensureSpace(doc, y, 10);
    y = addText(doc, `${record.studentRegNo} | ${record.round} | ${record.markerName} | ${record.totalScore}/${record.maxScore} | ${record.status}`, PAGE_LEFT, y, MAX_TEXT_WIDTH, 4.5);
    if (record.feedback) y = addText(doc, `Feedback: ${record.feedback}`, PAGE_LEFT + 3, y, MAX_TEXT_WIDTH - 3, 4.2);
  });
  const moderation = markingState.examModerationRecords.filter((item: any) => records.some((record) => record.id === item.markingRecordId));
  y = drawSectionTitle(doc, 'Moderation decisions', y + 4);
  if (!moderation.length) y = addText(doc, 'No moderation records found.', PAGE_LEFT, y, MAX_TEXT_WIDTH, 4.5);
  moderation.forEach((item: any) => {
    y = ensureSpace(doc, y, 9);
    y = addText(doc, `${item.moderatorName}: ${item.previousTotalScore} -> ${item.adjustedTotalScore} | ${item.outcome} | ${item.reason}`, PAGE_LEFT, y, MAX_TEXT_WIDTH, 4.5);
  });
  drawFooter(doc, `MARKING REPORT ${exam.code}`);
  auditPdf(actor, 'MARKING_REPORT', exam.id);
  return new Uint8Array(doc.output('arraybuffer'));
}

function buildExaminationPack(exam: SecureExamDefinitionRecord): Uint8Array {
  const doc = createDocument('EXAMINATION PACK - CONFIDENTIAL', exam, exam.code);
  let y = drawSectionTitle(doc, 'Pack contents', 83);
  y = addText(doc, 'Part A: Candidate question paper. Part B: Confidential answer key and marking reference.', PAGE_LEFT, y, MAX_TEXT_WIDTH, 4.5);
  y = addText(doc, 'This combined pack is restricted to authorised examination personnel. Store and print securely.', PAGE_LEFT, y + 2, MAX_TEXT_WIDTH, 4.5);
  y = drawSectionTitle(doc, 'PART A - QUESTION PAPER', y + 5);
  y = addInstructions(doc, exam.instructions ?? [], y);
  exam.questions.forEach((question) => {
    y = drawQuestion(doc, question, y + 3, 'QUESTION');
  });
  doc.addPage();
  y = drawPageHeader(doc);
  y = drawSectionTitle(doc, 'PART B - CONFIDENTIAL ANSWER KEY', y);
  y = addText(doc, 'Do not distribute Part B to candidates. Use only for authorised marking.', PAGE_LEFT, y, MAX_TEXT_WIDTH, 4.5);
  exam.questions.forEach((question) => {
    y = drawQuestion(doc, question, y + 3, 'KEY');
  });
  drawWatermark(doc, 'CONFIDENTIAL');
  drawFooter(doc, `EXAMINATION PACK ${exam.code}`);
  return new Uint8Array(doc.output('arraybuffer'));
}

export const examPdfService = {
  questionPaper(examId: string, actor: ExamPdfActor, options: ExamPdfOptions = {}) {
    const exam = findExam(examId);
    if (!exam.isPublished && !options.allowDraft) {
      throw new SecureExamHttpError(403, 'Only published examinations can produce a candidate question paper.');
    }
    const effectiveOptions: ExamPdfOptions =
      !exam.isPublished && options.allowDraft
        ? { ...options, watermark: options.watermark ?? 'DRAFT - UNPUBLISHED' }
        : options;
    return {
      filename: `${exam.code}-question-paper.pdf`,
      bytes: buildQuestionPaper(exam, actor, effectiveOptions),
    };
  },

  answerKey(examId: string, actor: ExamPdfActor) {
    const exam = findExam(examId);
    return { filename: `${exam.code}-confidential-answer-key.pdf`, bytes: buildAnswerKey(exam, actor) };
  },

  markedPaper(sessionId: string, studentId: string, actor: ExamPdfActor, options: ExamPdfOptions = {}) {
    const session = findSession(sessionId);
    if (session.studentId !== studentId) throw new SecureExamHttpError(404, 'Examination session not found.');
    if (session.status !== 'SUBMITTED') throw new SecureExamHttpError(409, 'Submit the examination before requesting a marked paper.');
    const exam = findExam(session.examId);
    return { filename: `${exam.code}-${session.studentRegNo}-marked-paper.pdf`, bytes: buildMarkedPaper(exam, session, actor, options) };
  },

  staffMarkedPaper(sessionId: string, actor: ExamPdfActor, options: ExamPdfOptions = {}) {
    const session = findSession(sessionId);
    if (session.status !== 'SUBMITTED') throw new SecureExamHttpError(409, 'Only submitted examination sessions can be marked and exported.');
    const exam = findExam(session.examId);
    return { filename: `${exam.code}-${session.studentRegNo}-marked-paper.pdf`, bytes: buildMarkedPaper(exam, session, actor, options, false) };
  },

  markingReport(examId: string, actor: ExamPdfActor) {
    const exam = findExam(examId);
    return { filename: `${exam.code}-marking-report.pdf`, bytes: buildMarkingReport(exam, actor) };
  },

  examinationPack(examId: string, actor: ExamPdfActor) {
    const exam = findExam(examId);
    const bytes = buildExaminationPack(exam);
    auditPdf(actor, 'EXAMINATION_PACK', exam.id);
    return { filename: `${exam.code}-confidential-examination-pack.pdf`, bytes };
  },

  listDownloadableStudentPapers(studentId: string) {
    const db = getDb() as unknown as Record<string, any>;
    return (db.secureExamSessions ?? [])
      .filter((session: SecureExamSessionRecord) => session.studentId === studentId && session.status === 'SUBMITTED')
      .map((session: SecureExamSessionRecord) => {
        const exam = (db.secureExamDefinitions ?? []).find((item: SecureExamDefinitionRecord) => item.id === session.examId);
        const decision = getResultDecision(session.examId, session.studentRegNo);
        return {
          sessionId: session.id,
          examId: session.examId,
          examTitle: exam?.title ?? 'Examination',
          examCode: exam?.code ?? session.examId,
          submittedAt: session.submittedAt ?? null,
          markedPaperAvailable: decision?.status === 'RELEASED',
          resultStatus: decision?.status ?? 'PENDING',
        };
      });
  },
};
