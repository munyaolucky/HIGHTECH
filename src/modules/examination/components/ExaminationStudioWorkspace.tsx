import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Download,
  FileCheck2,
  FileKey2,
  FileText,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  Save,
  Sparkles,
  Trash2,
  UploadCloud,
} from 'lucide-react';

export type StudioQuestionType =
  | 'SINGLE_CHOICE'
  | 'MULTIPLE_CHOICE'
  | 'TRUE_FALSE'
  | 'FILL_IN_THE_BLANK'
  | 'SHORT_ANSWER'
  | 'ESSAY'
  | 'MATCHING'
  | 'ORDERING'
  | 'PRACTICAL'
  | 'PROGRAMMING'
  | 'NUMERIC'
  | 'IMAGE_LABEL'
  | 'ORAL'
  | 'SPELLING';

export const STUDIO_QUESTION_FORMAT_LABELS: Record<StudioQuestionType, string> = {
  SINGLE_CHOICE: 'Single Choice (MCQ)',
  MULTIPLE_CHOICE: 'Multiple Select',
  TRUE_FALSE: 'True / False',
  FILL_IN_THE_BLANK: 'Fill in the Blank',
  SHORT_ANSWER: 'Short Answer',
  ESSAY: 'Structured / Essay',
  MATCHING: 'Matching Pairs',
  ORDERING: 'Sequence / Ordering',
  PRACTICAL: 'Practical Task',
  PROGRAMMING: 'Programming / Code',
  NUMERIC: 'Numeric / Calculation',
  IMAGE_LABEL: 'Diagram / Image Label',
  ORAL: 'Oral / Viva Prompt',
  SPELLING: 'Spelling / Dictation',
};

export interface StudioOption {
  id: string;
  text: string;
}

export interface StudioQuestionItem {
  id: string;
  number: number;
  type: StudioQuestionType;
  text: string;
  marks: number;
  options?: StudioOption[];
  correctOptionIds?: string[];
  correctAnswer?: string;
  expectedAnswer?: string;
  acceptedAnswers?: string[];
  needsAnswerReview?: boolean;
}

export interface StudioExamSummary {
  id: string;
  code: string;
  title: string;
  subject: string;
  unitCode: string;
  durationMinutes: number;
  totalMarks: number;
  passMarks: number;
  startsAt: string;
  endsAt: string;
  maxAttempts: number;
  randomizeQuestions?: boolean;
  isPublished: boolean;
  deliveryMode: 'ONLINE' | 'PAPER' | 'HYBRID';
  sourceDocumentName: string | null;
  createdByName: string | null;
  questionCount: number;
  needsAnswerReviewCount: number;
  updatedAt: string;
}

type DeliveryMode = 'ONLINE' | 'PAPER' | 'HYBRID';

interface Props {
  mode?: 'LECTURER' | 'EXAM_OFFICE';
  onNotify?: (type: 'ok' | 'err', text: string) => void;
}

const MAX_CLIENT_BYTES = 20 * 1024 * 1024;

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected file.'));
    reader.onload = () => {
      const res = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = res.indexOf(',');
      resolve(commaIdx >= 0 ? res.slice(commaIdx + 1) : res);
    };
    reader.readAsDataURL(file);
  });
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

function dateTimeInputValue(value: string | Date): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

export default function ExaminationStudioWorkspace({ mode = 'LECTURER', onNotify }: Props) {
  const [step, setStep] = useState<'UPLOAD' | 'REVIEW' | 'DELIVER'>('UPLOAD');
  const [examList, setExamList] = useState<StudioExamSummary[]>([]);
  const [loadingList, setLoadingList] = useState(false);

  // Upload & extraction state
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [useAiExtraction, setUseAiExtraction] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [extractWarnings, setExtractWarnings] = useState<string[]>([]);
  const [extractedPreview, setExtractedPreview] = useState('');
  const [sourceDocumentName, setSourceDocumentName] = useState('');

  // Editable exam draft state
  const [editingExamId, setEditingExamId] = useState<string | null>(null);
  const [isPublished, setIsPublished] = useState(false);
  const [examCode, setExamCode] = useState('CSC301-STUDIO-2026');
  const [examTitle, setExamTitle] = useState('Converted Examination Paper');
  const [unitCode, setUnitCode] = useState('CSC 301');
  const [subject, setSubject] = useState('Computer Science & Software Engineering');
  const [durationMinutes, setDurationMinutes] = useState(90);
  const [passMarks, setPassMarks] = useState(15);
  const [maxAttempts, setMaxAttempts] = useState(1);
  const [randomizeQuestions, setRandomizeQuestions] = useState(false);
  const [startsAt, setStartsAt] = useState(() => dateTimeInputValue(new Date()));
  const [endsAt, setEndsAt] = useState(() => dateTimeInputValue(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)));
  const [deliveryMode, setDeliveryMode] = useState<DeliveryMode>('HYBRID');
  const [instructionsText, setInstructionsText] = useState(
    'Answer all questions clearly.\nRead each question carefully before submitting.'
  );
  const [questions, setQuestions] = useState<StudioQuestionItem[]>([]);

  // Delivery / PDF export state
  const [saving, setSaving] = useState(false);
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);
  const [candidateSessionId, setCandidateSessionId] = useState('');
  const [banner, setBanner] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const showMessage = useCallback(
    (type: 'ok' | 'err', text: string) => {
      setBanner({ type, text });
      onNotify?.(type, text);
    },
    [onNotify]
  );

  const loadExams = useCallback(async () => {
    setLoadingList(true);
    try {
      const res = await fetch('/api/exams/supervisor/studio/exams', { credentials: 'include' });
      const body = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(body?.data?.exams)) {
        setExamList(body.data.exams);
      }
    } catch {
      // Ignore silent load errors when unauthenticated during SSR/tests
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    void loadExams();
  }, [loadExams]);

  const totalMarks = useMemo(
    () => questions.reduce((sum, q) => sum + (Number(q.marks) || 0), 0),
    [questions]
  );

  const pendingAnswerCount = useMemo(
    () => questions.filter((q) => q.needsAnswerReview).length,
    [questions]
  );

  const handleExtractFile = async () => {
    if (!selectedFile) {
      showMessage('err', 'Choose a PDF, Word (.docx), Text (.txt), or scanned image file first.');
      return;
    }
    if (selectedFile.size > MAX_CLIENT_BYTES) {
      showMessage('err', 'File exceeds the 20 MB maximum size allowed for exam upload.');
      return;
    }

    setExtracting(true);
    setBanner(null);
    try {
      const base64Content = await readFileAsBase64(selectedFile);
      const res = await fetch('/api/exams/supervisor/studio/extract', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fileName: selectedFile.name,
          mimeType: selectedFile.type || undefined,
          base64Content,
          useAi: useAiExtraction,
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(body?.error || `Extraction failed (${res.status}).`);
      }

      const data = body.data;
      setSourceDocumentName(data.fileName ?? selectedFile.name);
      setExtractedPreview(String(data.extractedTextPreview ?? ''));
      setExtractWarnings(Array.isArray(data.warnings) ? data.warnings : []);
      if (Array.isArray(data.instructions) && data.instructions.length > 0) {
        setInstructionsText(data.instructions.join('\n'));
      }
      const extractedQuestions: StudioQuestionItem[] = Array.isArray(data.questions)
        ? data.questions.map((q: StudioQuestionItem, idx: number) => ({
            ...q,
            number: q.number || idx + 1,
            type: (q.type || 'SHORT_ANSWER') as StudioQuestionType,
            marks: Number(q.marks) || 2,
          }))
        : [];

      setQuestions(extractedQuestions);
      setPassMarks(Math.ceil(extractedQuestions.reduce((total, question) => total + question.marks, 0) / 2));
      setStartsAt(dateTimeInputValue(new Date()));
      setEndsAt(dateTimeInputValue(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)));
      setMaxAttempts(1);
      setEditingExamId(null);
      setIsPublished(false);
      setExamTitle(selectedFile.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '));
      setStep('REVIEW');
      showMessage(
        'ok',
        `Extracted ${extractedQuestions.length} question(s) from ${selectedFile.name}. Review all items and fill any missing answers before saving.`
      );
    } catch (err) {
      showMessage('err', err instanceof Error ? err.message : 'Unable to parse uploaded paper.');
    } finally {
      setExtracting(false);
    }
  };

  const handleLoadExistingExam = async (examId: string) => {
    if (!examId) return;
    setBanner(null);
    try {
      const res = await fetch(`/api/exams/supervisor/studio/exams/${encodeURIComponent(examId)}`, {
        credentials: 'include',
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body?.error || 'Could not load examination.');
      const exam = body.data.exam;
      setEditingExamId(exam.id);
      setIsPublished(Boolean(exam.isPublished));
      setExamCode(exam.code);
      setExamTitle(exam.title);
      setUnitCode(exam.unitCode);
      setSubject(exam.subject || exam.unitCode);
      setDurationMinutes(Number(exam.durationMinutes) || 90);
      setPassMarks(Number(exam.passMarks) || Math.ceil(Number(exam.totalMarks) / 2));
      setMaxAttempts(Number(exam.maxAttempts) || 1);
      setRandomizeQuestions(Boolean(exam.randomizeQuestions));
      setStartsAt(dateTimeInputValue(exam.startsAt));
      setEndsAt(dateTimeInputValue(exam.endsAt));
      setDeliveryMode((exam.deliveryMode as DeliveryMode) || 'HYBRID');
      setSourceDocumentName(exam.sourceDocumentName || '');
      setInstructionsText(Array.isArray(exam.instructions) ? exam.instructions.join('\n') : '');
      setQuestions(
        Array.isArray(exam.questions)
          ? exam.questions.map((q: StudioQuestionItem, idx: number) => ({
              ...q,
              number: q.number || idx + 1,
              marks: Number(q.marks) || 1,
            }))
          : []
      );
      setStep('REVIEW');
      showMessage('ok', `Loaded "${exam.title}" (${exam.code}) into studio editor.`);
    } catch (err) {
      showMessage('err', err instanceof Error ? err.message : 'Failed to load examination.');
    }
  };

  const handleAddBlankQuestion = () => {
    const nextNum = questions.length + 1;
    setQuestions((prev) => [
      ...prev,
      {
        id: `Q-NEW-${Date.now()}`,
        number: nextNum,
        type: 'SHORT_ANSWER',
        text: '',
        marks: 2,
        correctAnswer: '',
        needsAnswerReview: true,
      },
    ]);
    setStep('REVIEW');
  };

  const handleUpdateQuestion = (index: number, patch: Partial<StudioQuestionItem>) => {
    setQuestions((prev) =>
      prev.map((q, idx) => {
        if (idx !== index) return q;
        const updated = { ...q, ...patch };
        const hasOptionKey = Boolean(updated.correctOptionIds && updated.correctOptionIds.length > 0);
        const hasTextKey = Boolean(String(updated.correctAnswer ?? '').trim());
        if (hasOptionKey || hasTextKey) {
          updated.needsAnswerReview = false;
        }
        return updated;
      })
    );
  };

  const handleAddOption = (qIndex: number) => {
    setQuestions((prev) =>
      prev.map((q, idx) => {
        if (idx !== qIndex) return q;
        const opts = q.options ? [...q.options] : [];
        const nextId = String.fromCharCode(65 + opts.length);
        opts.push({ id: nextId, text: `Option ${nextId}` });
        return { ...q, options: opts };
      })
    );
  };

  const handleToggleCorrectOption = (qIndex: number, optionId: string, multi: boolean) => {
    setQuestions((prev) =>
      prev.map((q, idx) => {
        if (idx !== qIndex) return q;
        const existing = q.correctOptionIds ?? [];
        const next = multi
          ? existing.includes(optionId)
            ? existing.filter((id) => id !== optionId)
            : [...existing, optionId]
          : [optionId];
        return {
          ...q,
          correctOptionIds: next,
          correctAnswer: next.join(', '),
          needsAnswerReview: next.length === 0,
        };
      })
    );
  };

  const handleRemoveQuestion = (index: number) => {
    setQuestions((prev) =>
      prev
        .filter((_, idx) => idx !== index)
        .map((q, i) => ({ ...q, number: i + 1 }))
    );
  };

  const handleSaveDraft = async () => {
    if (questions.length === 0) {
      showMessage('err', 'Add or extract at least one question before saving.');
      return;
    }
    setSaving(true);
    setBanner(null);
    try {
      const instructions = instructionsText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);

      const url = editingExamId
        ? `/api/exams/supervisor/studio/exams/${encodeURIComponent(editingExamId)}`
        : '/api/exams/supervisor/studio/exams';
      const method = editingExamId ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: examCode,
          title: examTitle,
          subject,
          unitCode,
          durationMinutes: Number(durationMinutes) || 90,
          passMarks: Number(passMarks) || 0,
          maxAttempts: Number(maxAttempts) || 1,
          randomizeQuestions,
          startsAt: new Date(startsAt).toISOString(),
          endsAt: new Date(endsAt).toISOString(),
          deliveryMode,
          sourceDocumentName: sourceDocumentName || undefined,
          instructions,
          questions,
        }),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body?.error || `Save failed (${res.status}).`);

      const saved = body.data.exam;
      setEditingExamId(saved.id);
      setIsPublished(Boolean(saved.isPublished));
      await loadExams();
      setStep('DELIVER');
      showMessage(
        'ok',
        `Saved draft "${saved.title}" (${saved.code}). Unpublished until reviewed and published by Examination Office.`
      );
    } catch (err) {
      showMessage('err', err instanceof Error ? err.message : 'Unable to save examination draft.');
    } finally {
      setSaving(false);
    }
  };

  const handlePublishExam = async () => {
    if (!editingExamId) return;
    setSaving(true);
    setBanner(null);
    try {
      const res = await fetch(
        `/api/exams/supervisor/studio/exams/${encodeURIComponent(editingExamId)}/publish`,
        { method: 'POST', credentials: 'include' }
      );
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body?.error || `Publish failed (${res.status}).`);
      setIsPublished(true);
      await loadExams();
      showMessage('ok', `Published "${body.data.exam.title}" for its scheduled examination window.`);
    } catch (publishError) {
      showMessage('err', publishError instanceof Error ? publishError.message : 'Unable to publish examination.');
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadPdf = async (
    kind: 'question-paper' | 'answer-key' | 'marked-paper'
  ) => {
    if (!editingExamId && kind !== 'marked-paper') {
      showMessage('err', 'Save your draft examination first before generating its PDF.');
      return;
    }
    if (kind === 'marked-paper' && !candidateSessionId.trim()) {
      showMessage('err', 'Enter a submitted candidate session ID to export a marked script.');
      return;
    }

    setDownloadingKey(kind);
    setBanner(null);
    try {
      const url =
        kind === 'question-paper'
          ? `/api/exams/pdf/${encodeURIComponent(editingExamId!)}/question-paper?allowDraft=true`
          : kind === 'answer-key'
          ? `/api/exams/pdf/${encodeURIComponent(editingExamId!)}/answer-key`
          : `/api/exams/pdf/sessions/${encodeURIComponent(candidateSessionId.trim())}/marked-paper?includeExplanations=true`;

      const res = await fetch(url, {
        credentials: 'include',
        headers: { Accept: 'application/pdf' },
      });
      if (!res.ok) {
        const errBody = await res.json().catch(() => ({}));
        throw new Error(errBody?.error || `PDF download denied or failed (${res.status}).`);
      }
      const blob = await res.blob();
      const disp = res.headers.get('content-disposition') ?? '';
      const match = disp.match(/filename="?([^";]+)"?/i);
      triggerDownload(blob, match?.[1] ?? `${examCode}-${kind}.pdf`);
      showMessage('ok', `Downloaded ${kind.replace('-', ' ')} PDF successfully.`);
    } catch (err) {
      showMessage('err', err instanceof Error ? err.message : 'Failed to generate PDF.');
    } finally {
      setDownloadingKey(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#1769AA] dark:text-blue-400">
              {mode === 'LECTURER' ? 'Lecturer Exam Converter' : 'Examination Directorate Studio'}
            </p>
            <h2 className="text-xl font-bold text-[#092c60] dark:text-white">
              PDF-to-Online Exam Studio &amp; Marking Sheet Generator
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 max-w-3xl">
              Upload any past paper or test (.pdf, .docx, .txt, .png, .jpg), convert questions into editable online CBT format across 14 question types, verify missing marking keys without fabrication, and export clean PDF papers or marked scripts.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {[
              { id: 'UPLOAD' as const, label: '1. Upload Paper' },
              { id: 'REVIEW' as const, label: `2. Review Questions (${questions.length})` },
              { id: 'DELIVER' as const, label: '3. Deliver & Download' },
            ].map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setStep(s.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 border transition-colors ${
                  step === s.id
                    ? 'bg-[#092c60] text-white border-[#092c60]'
                    : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        {/* Summary Metrics Strip */}
        <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
          <div>
            <span className="text-slate-500 dark:text-slate-400 block">Questions Loaded</span>
            <strong className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {questions.length}
            </strong>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400 block">Total Paper Marks</span>
            <strong className="text-base font-bold font-mono tabular-nums text-slate-900 dark:text-white">
              {totalMarks} marks
            </strong>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400 block">Answers Needing Entry</span>
            <strong
              className={`text-base font-bold font-mono tabular-nums ${
                pendingAnswerCount > 0 ? 'text-amber-700 dark:text-amber-400' : 'text-emerald-700 dark:text-emerald-400'
              }`}
            >
              {pendingAnswerCount}
            </strong>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400 block">Publication Status</span>
            <strong className="text-base font-bold text-[#092c60] dark:text-blue-300">
              {editingExamId ? (isPublished ? 'Published Live' : 'Saved Draft (Unpublished)') : 'Unsaved Workspace'}
            </strong>
          </div>
        </div>
      </div>

      {banner && (
        <div
          role={banner.type === 'err' ? 'alert' : 'status'}
          className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs font-medium ${
            banner.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-red-200 bg-red-50 text-red-900'
          }`}
        >
          <div className="flex items-center gap-2">
            {banner.type === 'ok' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
            <span>{banner.text}</span>
          </div>
          <button type="button" onClick={() => setBanner(null)} className="underline shrink-0">
            Dismiss
          </button>
        </div>
      )}

      {/* STEP 1: UPLOAD PAPER OR OPEN EXISTING */}
      {step === 'UPLOAD' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
            <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <UploadCloud size={18} className="text-[#1769AA]" />
              Upload Examination Question Paper (Max 20 MB)
            </h3>

            <label className="block rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-6 text-center cursor-pointer hover:border-[#1769AA]">
              <input
                type="file"
                accept=".pdf,.docx,.txt,.png,.jpg,.jpeg"
                onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                className="sr-only"
              />
              <FileText size={28} className="mx-auto text-[#1769AA] mb-2" />
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                {selectedFile ? selectedFile.name : 'Click to choose a PDF, DOCX, TXT, or Scanned Image'}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {selectedFile
                  ? `${(selectedFile.size / (1024 * 1024)).toFixed(2)} MB ready for extraction`
                  : 'Accepted formats: .pdf, .docx, .txt, .png, .jpg / .jpeg up to 20 MB'}
              </p>
            </label>

            <label className="flex items-start gap-3 rounded-xl border border-slate-200 dark:border-slate-700 p-3.5 text-xs text-slate-700 dark:text-slate-200">
              <input
                type="checkbox"
                checked={useAiExtraction}
                onChange={(e) => setUseAiExtraction(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                <strong className="flex items-center gap-1 text-slate-900 dark:text-white">
                  <Sparkles size={13} className="text-amber-500" />
                  Use AI / OCR Vision Extraction (Recommended for scanned PDFs &amp; images)
                </strong>
                Requires configured server AI OCR credentials. Strictly extracts explicit marking keys only and leaves unprovided answers blank for lecturer entry.
              </span>
            </label>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={extracting || !selectedFile}
                onClick={() => void handleExtractFile()}
                className="inline-flex items-center gap-2 rounded-xl bg-[#092c60] hover:bg-[#0c397c] px-5 py-2.5 text-xs font-semibold text-white whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                {extracting ? <Loader2 size={15} className="animate-spin" /> : <UploadCloud size={15} />}
                {extracting ? 'Extracting Questions...' : 'Convert Paper to Questions'}
              </button>

              <button
                type="button"
                onClick={handleAddBlankQuestion}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-4 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <Plus size={15} /> Start Blank Question Set
              </button>
            </div>

            {extractWarnings.length > 0 && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900 space-y-1">
                {extractWarnings.map((w, i) => (
                  <p key={i}>{w}</p>
                ))}
              </div>
            )}
          </div>

          {/* Saved Studio Exams List */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Saved Exams &amp; Drafts
              </h3>
              <button
                type="button"
                onClick={() => void loadExams()}
                disabled={loadingList}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <RefreshCw size={12} /> Refresh
              </button>
            </div>
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {examList.length === 0 ? (
                <p className="text-xs text-slate-500 py-4 text-center">
                  No studio papers saved yet. Upload a paper or click Start Blank Question Set.
                </p>
              ) : (
                examList.map((ex) => (
                  <button
                    key={ex.id}
                    type="button"
                    onClick={() => void handleLoadExistingExam(ex.id)}
                    className={`w-full text-left rounded-xl border p-3 transition-colors ${
                      editingExamId === ex.id
                        ? 'border-[#092c60] bg-blue-50/50 dark:bg-slate-800'
                        : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-bold text-[#092c60] dark:text-blue-300 truncate">
                        {ex.code}
                      </span>
                      <span className="font-mono text-[11px] text-slate-500 shrink-0">
                        {ex.isPublished ? 'Published' : 'Draft'} · {ex.questionCount} Qs
                      </span>
                    </div>
                    <p className="text-xs font-semibold text-slate-900 dark:text-white mt-1 truncate">
                      {ex.title}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {ex.unitCode} · {ex.totalMarks} marks · Mode: {ex.deliveryMode}
                    </p>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* STEP 2: REVIEW & EDIT QUESTIONS */}
      {step === 'REVIEW' && (
        <div className="space-y-5">
          {/* Paper Metadata Card */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Examination Details &amp; Delivery Settings
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Exam Code
                </label>
                <input
                  type="text"
                  value={examCode}
                  onChange={(e) => setExamCode(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Unit Code
                </label>
                <input
                  type="text"
                  value={unitCode}
                  onChange={(e) => setUnitCode(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Duration (Minutes)
                </label>
                <input
                  type="number"
                  min={10}
                  max={360}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Delivery Mode
                </label>
                <select
                  value={deliveryMode}
                  onChange={(e) => setDeliveryMode(e.target.value as DeliveryMode)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2"
                >
                  <option value="HYBRID">Hybrid (Online CBT + Printable PDF)</option>
                  <option value="ONLINE">Online CBT Examination</option>
                  <option value="PAPER">Printable Paper Only</option>
                </select>
              </div>
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Pass Marks
                </label>
                <input
                  type="number"
                  min={0}
                  max={totalMarks}
                  value={passMarks}
                  onChange={(e) => setPassMarks(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 font-mono"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Maximum Attempts
                </label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={maxAttempts}
                  onChange={(e) => setMaxAttempts(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 font-mono"
                />
              </div>
              <label className="flex items-center gap-2 font-medium text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={randomizeQuestions}
                  onChange={(e) => setRandomizeQuestions(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 dark:border-slate-700"
                />
                Randomize questions &amp; options per candidate
              </label>
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Opens at
                </label>
                <input
                  type="datetime-local"
                  required
                  value={startsAt}
                  onChange={(e) => setStartsAt(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Closes at
                </label>
                <input
                  type="datetime-local"
                  required
                  value={endsAt}
                  onChange={(e) => setEndsAt(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Examination Title
                </label>
                <input
                  type="text"
                  value={examTitle}
                  onChange={(e) => setExamTitle(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Candidate Instructions (One per line)
                </label>
                <textarea
                  rows={2}
                  value={instructionsText}
                  onChange={(e) => setInstructionsText(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2"
                />
              </div>
            </div>
          </div>

          {extractedPreview && (
            <details className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-xs">
              <summary className="cursor-pointer font-semibold text-slate-700 dark:text-slate-200">
                View Raw Extracted Text Preview ({sourceDocumentName})
              </summary>
              <pre className="mt-2 whitespace-pre-wrap font-mono text-[11px] text-slate-600 dark:text-slate-300 max-h-48 overflow-y-auto">
                {extractedPreview}
              </pre>
            </details>
          )}

          {/* Question List */}
          <div className="space-y-4">
            {questions.map((q, idx) => (
              <div
                key={q.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-bold text-[#092c60] dark:text-blue-300">
                      Q{q.number}
                    </span>
                    <select
                      value={q.type}
                      onChange={(e) =>
                        handleUpdateQuestion(idx, {
                          type: e.target.value as StudioQuestionType,
                          options:
                            e.target.value === 'TRUE_FALSE' && (!q.options || q.options.length === 0)
                              ? [
                                  { id: 'A', text: 'True' },
                                  { id: 'B', text: 'False' },
                                ]
                              : q.options,
                        })
                      }
                      className="rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1.5 font-medium"
                    >
                      {(Object.keys(STUDIO_QUESTION_FORMAT_LABELS) as StudioQuestionType[]).map((t) => (
                        <option key={t} value={t}>
                          {STUDIO_QUESTION_FORMAT_LABELS[t]}
                        </option>
                      ))}
                    </select>
                    <label className="inline-flex items-center gap-1.5">
                      <span className="text-slate-500">Marks:</span>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={q.marks}
                        onChange={(e) =>
                          handleUpdateQuestion(idx, { marks: Math.max(1, Number(e.target.value) || 1) })
                        }
                        className="w-16 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1 font-mono"
                      />
                    </label>
                    {q.needsAnswerReview && (
                      <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                        Needs Lecturer Answer
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleRemoveQuestion(idx)}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50 whitespace-nowrap shrink-0"
                  >
                    <Trash2 size={13} /> Remove
                  </button>
                </div>

                <textarea
                  rows={2}
                  value={q.text}
                  onChange={(e) => handleUpdateQuestion(idx, { text: e.target.value })}
                  placeholder="Enter question prompt..."
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                />

                {(q.type === 'SINGLE_CHOICE' ||
                  q.type === 'MULTIPLE_CHOICE' ||
                  q.type === 'TRUE_FALSE') && (
                  <div className="space-y-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/50 p-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-700 dark:text-slate-200">
                        Options (Select correct answer from key or lecturer entry)
                      </span>
                      <button
                        type="button"
                        onClick={() => handleAddOption(idx)}
                        className="text-xs font-semibold text-[#1769AA] hover:underline whitespace-nowrap shrink-0"
                      >
                        + Add Option
                      </button>
                    </div>
                    {(q.options ?? []).map((opt, optIdx) => {
                      const isCorrect = (q.correctOptionIds ?? []).includes(opt.id);
                      return (
                        <div key={opt.id} className="flex items-center gap-2">
                          <input
                            type={q.type === 'MULTIPLE_CHOICE' ? 'checkbox' : 'radio'}
                            name={`correct-${q.id}`}
                            checked={isCorrect}
                            onChange={() =>
                              handleToggleCorrectOption(idx, opt.id, q.type === 'MULTIPLE_CHOICE')
                            }
                            aria-label={`Mark option ${opt.id} as correct`}
                          />
                          <span className="font-mono font-bold w-6">{opt.id}.</span>
                          <input
                            type="text"
                            value={opt.text}
                            onChange={(e) => {
                              const nextOpts = (q.options ?? []).map((o, oI) =>
                                oI === optIdx ? { ...o, text: e.target.value } : o
                              );
                              handleUpdateQuestion(idx, { options: nextOpts });
                            }}
                            className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5"
                          />
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="text-xs">
                  <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Official Answer / Marking Scheme Reference (Only supplied or entered — never auto-guessed)
                  </label>
                  <input
                    type="text"
                    value={q.correctAnswer ?? ''}
                    onChange={(e) =>
                      handleUpdateQuestion(idx, {
                        correctAnswer: e.target.value,
                        expectedAnswer: e.target.value,
                        acceptedAnswers: e.target.value.trim() ? [e.target.value.trim()] : [],
                        needsAnswerReview: !e.target.value.trim() && !(q.correctOptionIds?.length),
                      })
                    }
                    placeholder="Enter expected answer or key rubric guidance..."
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2"
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <button
              type="button"
              onClick={handleAddBlankQuestion}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Plus size={14} /> Add Question
            </button>
            <button
              type="button"
              disabled={saving || questions.length === 0 || isPublished}
              onClick={() => void handleSaveDraft()}
              className="inline-flex items-center gap-2 rounded-xl bg-[#092c60] hover:bg-[#0c397c] px-5 py-2.5 text-xs font-semibold text-white whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              {saving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              {isPublished ? 'Published Exam (Read Only)' : editingExamId ? 'Update Draft Exam' : 'Save Draft Exam (Unpublished)'}
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: DELIVER & DOWNLOAD */}
      {step === 'DELIVER' && (
        <div className="space-y-4">
          {mode === 'EXAM_OFFICE' && editingExamId && !isPublished && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4 dark:border-blue-900 dark:bg-blue-950/30">
              <div>
                <p className="text-xs font-bold text-blue-900 dark:text-blue-200">Examination Office publication</p>
                <p className="mt-1 text-[10px] text-blue-800 dark:text-blue-300">
                  Publishing exposes the exam to eligible students during the scheduled window. All question keys must be reviewed first.
                  {pendingAnswerCount > 0 ? ` ${pendingAnswerCount} question(s) still need review.` : ''}
                </p>
              </div>
              <button
                type="button"
                disabled={saving || pendingAnswerCount > 0}
                onClick={() => void handlePublishExam()}
                className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-bold text-white disabled:opacity-40"
              >
                {saving ? 'Publishing…' : 'Publish exam'}
              </button>
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* Card 1: Question Paper PDF */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="inline-flex rounded-xl bg-blue-50 p-2.5 text-[#092c60]">
                <BookOpen size={20} />
              </div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Download Printable Question Paper PDF
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Clean A4 question paper with HIGHTECH COLLEGE header, instructions, marks per question, and automatic draft watermark until published.
              </p>
            </div>
            <button
              type="button"
              disabled={Boolean(downloadingKey) || !editingExamId}
              onClick={() => void handleDownloadPdf('question-paper')}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#092c60] hover:bg-[#0c397c] px-4 py-2.5 text-xs font-semibold text-white whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              {downloadingKey === 'question-paper' ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Download size={14} />
              )}
              Download Question Paper PDF
            </button>
          </div>

          {/* Card 2: Confidential Answer Key PDF */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="inline-flex rounded-xl bg-amber-50 p-2.5 text-amber-800">
                <FileKey2 size={20} />
              </div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Confidential Marking Scheme &amp; Answer Key
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Exports the verified official answers and marking guidance with confidential watermark. Strictly gated by marking permissions.
              </p>
            </div>
            <button
              type="button"
              disabled={Boolean(downloadingKey) || !editingExamId}
              onClick={() => void handleDownloadPdf('answer-key')}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-700 hover:bg-amber-800 px-4 py-2.5 text-xs font-semibold text-white whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              {downloadingKey === 'answer-key' ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Download size={14} />
              )}
              Download Answer Key PDF
            </button>
          </div>

          {/* Card 3: Marked Candidate Script PDF */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="inline-flex rounded-xl bg-emerald-50 p-2.5 text-emerald-700">
                <FileCheck2 size={20} />
              </div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Marked Candidate Script PDF (Ticks &amp; Marks)
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Export an approved candidate&apos;s marked exam script with green checkmarks, red cross indicators, awarded marks, and examiner feedback.
              </p>
              <input
                type="text"
                value={candidateSessionId}
                onChange={(e) => setCandidateSessionId(e.target.value)}
                placeholder="Submitted session ID (e.g. EXAMSESS-...)"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-mono"
              />
            </div>
            <button
              type="button"
              disabled={Boolean(downloadingKey) || !candidateSessionId.trim()}
              onClick={() => void handleDownloadPdf('marked-paper')}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 px-4 py-2.5 text-xs font-semibold text-white whitespace-nowrap shrink-0 disabled:opacity-50"
            >
              {downloadingKey === 'marked-paper' ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Layers size={14} />
              )}
              Download Marked Script PDF
            </button>
          </div>
          </div>
        </div>
      )}
    </div>
  );
}
