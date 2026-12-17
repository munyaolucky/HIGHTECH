import { GoogleGenAI, Type } from '@google/genai';
import { getDb, saveDb, type PortalDatabase } from '../../data/store.ts';
import { examEngineExtensionsService } from './examEngineExtensions.service.ts';
import type {
  AIAssessmentJobRecord,
  AIAssessmentReviewRecord,
  AIHumanDecision,
  QuestionBankEntry,
  QuestionBankType,
  QuestionDifficulty,
} from './certification.types.ts';

export class AIAssessmentError extends Error {
  statusCode: number;
  constructor(statusCode: number, message: string) {
    super(message);
    this.statusCode = statusCode;
  }
}

export interface AIAssessmentActor {
  id: string;
  fullName: string;
  role: string;
}

export interface GeneratedQuestionDraftInput {
  title: string;
  prompt: string;
  questionType: QuestionBankType;
  difficulty: QuestionDifficulty;
  marks: number;
  options?: string[];
  correctAnswerKey?: string;
  explanation?: string;
}

export interface AIMarkingSuggestionOutput {
  suggestedScore: number;
  suggestedFeedback: string;
  confidenceScore: number;
  criterionBreakdown?: Array<{
    label: string;
    suggestedScore: number;
    maxMarks: number;
    note: string;
  }>;
}

export interface AIAssessmentProvider {
  readonly providerName: string;
  readonly modelName: string;
  generateQuestionDrafts(params: {
    examBody: string;
    moduleCode: string;
    moduleTitle: string;
    topic: string;
    difficulty: QuestionDifficulty;
    questionType: QuestionBankType;
    count: number;
  }): Promise<GeneratedQuestionDraftInput[]>;
  suggestMarking(params: {
    examTitle: string;
    moduleCode: string;
    studentResponseText: string;
    maxManualMarks: number;
    rubricCriteria: Array<{ label: string; description: string; maxMarks: number }>;
  }): Promise<AIMarkingSuggestionOutput>;
}

const VALID_QUESTION_TYPES = new Set<QuestionBankType>([
  'SINGLE_CHOICE_MCQ',
  'MULTIPLE_RESPONSE_MCQ',
  'TRUE_FALSE',
  'SHORT_ANSWER',
  'ESSAY',
  'FILL_IN_BLANKS',
  'MATCHING',
  'ORDERING',
  'NUMERICAL',
  'PRACTICAL_TASK',
  'PROGRAMMING_CODE',
  'PRONUNCIATION_AUDIO',
  'SPELLING_LANGUAGE',
]);

const VALID_DIFFICULTIES = new Set<QuestionDifficulty>(['EASY', 'MEDIUM', 'HARD']);

export class GeminiAssessmentProvider implements AIAssessmentProvider {
  readonly providerName = 'Google Gemini';
  readonly modelName = 'gemini-4-hydrogen';

  private getClient(): GoogleGenAI {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || !apiKey.trim()) {
      throw new AIAssessmentError(
        503,
        'Server-side GEMINI_API_KEY is not configured. Please configure GEMINI_API_KEY in environment settings.'
      );
    }
    return new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }

  async generateQuestionDrafts(params: {
    examBody: string;
    moduleCode: string;
    moduleTitle: string;
    topic: string;
    difficulty: QuestionDifficulty;
    questionType: QuestionBankType;
    count: number;
  }): Promise<GeneratedQuestionDraftInput[]> {
    const ai = this.getClient();
    const response = await ai.models.generateContent({
      model: this.modelName,
      contents: [
        `Generate ${params.count} college examination draft question(s) for HIGHTECH COLLEGE Kenya.`,
        `Awarding Body: ${params.examBody}`,
        `Module: ${params.moduleCode} - ${params.moduleTitle}`,
        `Topic: ${params.topic}`,
        `Difficulty: ${params.difficulty}`,
        `Question Type: ${params.questionType}`,
        `Return strict JSON array with title, prompt, questionType, difficulty, marks, options (if MCQ/TRUE_FALSE), correctAnswerKey, and explanation.`,
      ].join('\n'),
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              prompt: { type: Type.STRING },
              questionType: { type: Type.STRING },
              difficulty: { type: Type.STRING },
              marks: { type: Type.NUMBER },
              options: { type: Type.ARRAY, items: { type: Type.STRING } },
              correctAnswerKey: { type: Type.STRING },
              explanation: { type: Type.STRING },
            },
            required: ['title', 'prompt', 'marks'],
          },
        },
      },
    });

    const rawText = response.text || '';
    const parsed = JSON.parse(rawText) as unknown;
    return validateGeneratedQuestions(parsed, params.questionType, params.difficulty);
  }

  async suggestMarking(params: {
    examTitle: string;
    moduleCode: string;
    studentResponseText: string;
    maxManualMarks: number;
    rubricCriteria: Array<{ label: string; description: string; maxMarks: number }>;
  }): Promise<AIMarkingSuggestionOutput> {
    const ai = this.getClient();
    const rubricSummary =
      params.rubricCriteria.length > 0
        ? params.rubricCriteria
            .map((c) => `- ${c.label} (max ${c.maxMarks}): ${c.description}`)
            .join('\n')
        : `- Overall Technical Accuracy & Completeness (max ${params.maxManualMarks})`;

    const response = await ai.models.generateContent({
      model: this.modelName,
      contents: [
        `Assist a human lecturer by suggesting a provisional rubric score (strictly pending human review) for an examination submission.`,
        `Exam: ${params.examTitle} (${params.moduleCode})`,
        `Maximum Manual Marks: ${params.maxManualMarks}`,
        `Rubric Criteria:\n${rubricSummary}`,
        `Candidate Response / Evidence Summary:\n${params.studentResponseText}`,
        `Respond with JSON: { suggestedScore, suggestedFeedback, confidenceScore (0-100) }.`,
      ].join('\n\n'),
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            suggestedScore: { type: Type.NUMBER },
            suggestedFeedback: { type: Type.STRING },
            confidenceScore: { type: Type.NUMBER },
          },
          required: ['suggestedScore', 'suggestedFeedback', 'confidenceScore'],
        },
      },
    });

    const parsed = JSON.parse(response.text || '{}') as unknown;
    return validateMarkingSuggestion(parsed, params.maxManualMarks);
  }
}

export function validateGeneratedQuestions(
  raw: unknown,
  fallbackType: QuestionBankType,
  fallbackDifficulty: QuestionDifficulty
): GeneratedQuestionDraftInput[] {
  if (!Array.isArray(raw) || raw.length === 0) {
    throw new AIAssessmentError(502, 'AI provider returned an empty or non-array question payload.');
  }
  return raw.map((item, idx) => {
    if (!item || typeof item !== 'object') {
      throw new AIAssessmentError(502, `AI question item at index ${idx} is malformed.`);
    }
    const obj = item as Record<string, unknown>;
    const title = String(obj.title || '').trim();
    const prompt = String(obj.prompt || '').trim();
    const marks = Number(obj.marks);
    if (!title || !prompt || !Number.isFinite(marks) || marks <= 0 || marks > 100) {
      throw new AIAssessmentError(502, `AI question item at index ${idx} failed schema validation.`);
    }
    const qType = VALID_QUESTION_TYPES.has(obj.questionType as QuestionBankType)
      ? (obj.questionType as QuestionBankType)
      : fallbackType;
    const diff = VALID_DIFFICULTIES.has(obj.difficulty as QuestionDifficulty)
      ? (obj.difficulty as QuestionDifficulty)
      : fallbackDifficulty;
    const options = Array.isArray(obj.options)
      ? obj.options.map((o) => String(o).trim()).filter(Boolean)
      : undefined;
    return {
      title,
      prompt,
      questionType: qType,
      difficulty: diff,
      marks: Math.round(marks),
      options: options && options.length > 0 ? options : undefined,
      correctAnswerKey:
        obj.correctAnswerKey !== undefined ? String(obj.correctAnswerKey) : undefined,
      explanation: obj.explanation !== undefined ? String(obj.explanation) : undefined,
    };
  });
}

export function validateMarkingSuggestion(
  raw: unknown,
  maxManualMarks: number
): AIMarkingSuggestionOutput {
  if (!raw || typeof raw !== 'object') {
    throw new AIAssessmentError(502, 'AI provider returned malformed marking suggestion JSON.');
  }
  const obj = raw as Record<string, unknown>;
  const suggestedScore = Number(obj.suggestedScore);
  const suggestedFeedback = String(obj.suggestedFeedback || '').trim();
  const confidenceScore = Number(obj.confidenceScore ?? 75);

  if (
    !Number.isFinite(suggestedScore) ||
    suggestedScore < 0 ||
    suggestedScore > maxManualMarks ||
    !suggestedFeedback
  ) {
    throw new AIAssessmentError(
      502,
      `AI marking suggestion out of bounds (0..${maxManualMarks}) or missing feedback.`
    );
  }
  return {
    suggestedScore: Math.round(suggestedScore),
    suggestedFeedback,
    confidenceScore: Math.max(0, Math.min(100, Math.round(confidenceScore))),
  };
}

function ensureAiState(db: PortalDatabase) {
  const cs = db.certificationState;
  if (!Array.isArray(cs.aiAssessmentJobs)) cs.aiAssessmentJobs = [];
  if (!Array.isArray(cs.aiAssessmentReviews)) cs.aiAssessmentReviews = [];
  return cs;
}

let activeProvider: AIAssessmentProvider = new GeminiAssessmentProvider();

export function setAIAssessmentProviderForTesting(provider: AIAssessmentProvider) {
  activeProvider = provider;
}

export function resetAIAssessmentProvider() {
  activeProvider = new GeminiAssessmentProvider();
}

export const aiAssessmentService = {
  listJobsAndReviews() {
    const db = getDb();
    const cs = ensureAiState(db);
    return {
      jobs: cs.aiAssessmentJobs!,
      reviews: cs.aiAssessmentReviews!,
    };
  },

  async generateQuestionDrafts(
    actor: AIAssessmentActor,
    input: {
      examBody: string;
      programmeId?: string;
      moduleCode: string;
      topic: string;
      difficulty?: QuestionDifficulty;
      questionType?: QuestionBankType;
      count?: number;
    },
    providerOverride?: AIAssessmentProvider
  ) {
    const db = getDb();
    const cs = ensureAiState(db);
    const provider = providerOverride || activeProvider;

    const moduleCode = (input.moduleCode || 'ICDL-M03').trim().toUpperCase();
    const mod = cs.modules.find((m) => m.code.toUpperCase() === moduleCode) || cs.modules[0];
    const prog =
      cs.programmes.find((p) => p.id === (input.programmeId || mod?.programmeId)) ||
      cs.programmes[0];
    const dept = cs.departments.find((d) => d.id === prog?.departmentId) || cs.departments[0];
    const topicTitle = (input.topic || 'Core Assessment Competency').trim();
    const difficulty: QuestionDifficulty = input.difficulty || 'MEDIUM';
    const questionType: QuestionBankType = input.questionType || 'SINGLE_CHOICE_MCQ';
    const count = Math.max(1, Math.min(10, Number(input.count || 2)));

    const now = new Date().toISOString();
    const job: AIAssessmentJobRecord = {
      id: `aijob-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      jobType: 'GENERATE_QUESTIONS',
      status: 'PROCESSING',
      providerName: provider.providerName,
      modelName: provider.modelName,
      requestedById: actor.id,
      requestedByName: actor.fullName,
      targetEntityId: moduleCode,
      inputSummary: {
        examBody: input.examBody || prog?.examBody || 'ICDL',
        moduleCode,
        topic: topicTitle,
        difficulty,
        questionType,
        count,
      },
      outputSummary: {},
      errorMessage: null,
      createdAt: now,
      completedAt: null,
    };
    cs.aiAssessmentJobs!.unshift(job);
    saveDb(db);

    try {
      const drafts = await provider.generateQuestionDrafts({
        examBody: input.examBody || prog?.examBody || 'ICDL',
        moduleCode,
        moduleTitle: mod?.title || moduleCode,
        topic: topicTitle,
        difficulty,
        questionType,
        count,
      });
      const validated = validateGeneratedQuestions(drafts, questionType, difficulty);
      const createdQuestions: QuestionBankEntry[] = [];
      const createdReviews: AIAssessmentReviewRecord[] = [];
      const ts = new Date().toISOString();

      for (const item of validated) {
        cs.sequences.qSeq += 1;
        const qId = `qb-ai-${Date.now()}-${cs.sequences.qSeq}`;
        const code = `QB-AI-${String(cs.sequences.qSeq).padStart(4, '0')}`;

        // Strictly DRAFT — never APPROVED
        const qEntry: QuestionBankEntry = {
          id: qId,
          code,
          title: item.title,
          examBody: (input.examBody || prog?.examBody || 'ICDL') as QuestionBankEntry['examBody'],
          departmentId: dept?.id || 'cdept-ict',
          departmentName: dept?.name || 'ICT',
          programmeId: prog?.id || 'prog-icdl-001',
          programmeName: prog?.name || 'ICDL',
          moduleCode,
          moduleTitle: mod?.title || moduleCode,
          topicId: cs.questionTopics[0]?.id || 'qtop-001',
          topic: topicTitle,
          questionType: item.questionType,
          difficulty: item.difficulty,
          marks: item.marks,
          status: 'DRAFT',
          version: 1,
          authorId: actor.id,
          authorName: `${actor.fullName} (AI Assisted Draft)`,
          prompt: item.prompt,
          options: item.options,
          correctAnswerKey: item.correctAnswerKey || '',
          explanationForLecturer: item.explanation,
          rubricSummary: item.explanation || 'Mark awarded for correct answer matching criteria.',
          aiAssistedDraft: true,
          reviewerComments: [],
          approvalHistory: [],
          examPaperIds: [],
          reviewNotes: 'Generated via AI Studio — pending human lecturer inspection & approval.',
          versions: [
            {
              version: 1,
              title: item.title,
              prompt: item.prompt,
              marks: item.marks,
              status: 'DRAFT',
              editedByName: actor.fullName,
              changeNote: 'Initial AI-assisted draft generation',
              correctAnswerSummary: item.correctAnswerKey || '',
              editedAt: ts,
            },
          ],
          createdAt: ts,
          updatedAt: ts,
        };

        cs.questionBank.unshift(qEntry);
        createdQuestions.push(qEntry);

        const review: AIAssessmentReviewRecord = {
          id: `airev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          jobId: job.id,
          targetType: 'QUESTION_DRAFT',
          targetId: qEntry.id,
          markingSubmissionId: null,
          suggestedScore: null,
          suggestedFeedback: item.explanation || null,
          confidenceScore: 85,
          humanDecision: 'PENDING',
          lecturerOverrideScore: null,
          lecturerOverrideFeedback: null,
          reviewerId: null,
          reviewerName: null,
          reviewNote: null,
          reviewedAt: null,
          createdAt: ts,
        };
        cs.aiAssessmentReviews!.unshift(review);
        createdReviews.push(review);
      }

      job.status = 'COMPLETED';
      job.completedAt = ts;
      job.outputSummary = {
        createdQuestionIds: createdQuestions.map((q) => q.id),
        count: createdQuestions.length,
        allStatusDraft: true,
      };
      saveDb(db);
      return { job, questions: createdQuestions, reviews: createdReviews };
    } catch (err) {
      job.status = 'FAILED';
      job.completedAt = new Date().toISOString();
      job.errorMessage = err instanceof Error ? err.message : 'AI question generation failed.';
      saveDb(db);
      throw err instanceof AIAssessmentError
        ? err
        : new AIAssessmentError(502, job.errorMessage);
    }
  },

  async suggestExamMark(
    actor: AIAssessmentActor,
    input: {
      markingSubmissionId: string;
      rubricId?: string;
      studentResponseText?: string;
    },
    providerOverride?: AIAssessmentProvider
  ): Promise<{ job: AIAssessmentJobRecord; review: AIAssessmentReviewRecord | null }> {
    const db = getDb();
    const cs = ensureAiState(db);
    const provider = providerOverride || activeProvider;

    const sub = cs.markingSubmissions.find((m) => m.id === input.markingSubmissionId);
    if (!sub) {
      throw new AIAssessmentError(404, 'Marking submission not found.');
    }
    if (sub.moderationStatus === 'RELEASED') {
      throw new AIAssessmentError(409, 'Released submissions cannot receive AI draft suggestions.');
    }

    const maxManual = Math.max(0, sub.totalMarks - sub.objectiveScore);
    const rubric = (cs.examMarkingRubrics || []).find(
      (r) => r.id === input.rubricId || r.examId === sub.moduleCode
    );
    const rubricCriteria = (rubric?.criteria || []).map((c) => ({
      label: c.label,
      description: c.description,
      maxMarks: c.maxMarks,
    }));

    const responseText =
      (input.studentResponseText || '').trim() ||
      sub.practicalFeedback ||
      `Candidate ${sub.studentRegNo} submission ${sub.attemptRef} for ${sub.examTitle} (${sub.moduleCode}).`;

    const now = new Date().toISOString();
    const job: AIAssessmentJobRecord = {
      id: `aijob-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      jobType: 'SUGGEST_MARKING',
      status: 'PROCESSING',
      providerName: provider.providerName,
      modelName: provider.modelName,
      requestedById: actor.id,
      requestedByName: actor.fullName,
      targetEntityId: sub.id,
      inputSummary: {
        markingSubmissionId: sub.id,
        moduleCode: sub.moduleCode,
        maxManualMarks: maxManual,
      },
      outputSummary: {},
      errorMessage: null,
      createdAt: now,
      completedAt: null,
    };
    cs.aiAssessmentJobs!.unshift(job);
    saveDb(db);

    try {
      const suggestion = await provider.suggestMarking({
        examTitle: sub.examTitle,
        moduleCode: sub.moduleCode,
        studentResponseText: responseText,
        maxManualMarks: maxManual,
        rubricCriteria,
      });
      const validated = validateMarkingSuggestion(suggestion, maxManual);
      const ts = new Date().toISOString();

      // Store AI draft suggestion ONLY — never mutate final official marks
      sub.aiDraftScore = validated.suggestedScore;
      sub.aiDraftFeedback = `${validated.suggestedFeedback} (AI provisional suggestion — pending human review)`;
      if (sub.moderationStatus === 'PENDING_MARKING') {
        sub.moderationStatus = 'AI_DRAFT_PENDING_HUMAN_REVIEW';
      }

      const review: AIAssessmentReviewRecord = {
        id: `airev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        jobId: job.id,
        targetType: 'MARKING_SUGGESTION',
        targetId: sub.id,
        markingSubmissionId: sub.id,
        suggestedScore: validated.suggestedScore,
        suggestedFeedback: validated.suggestedFeedback,
        confidenceScore: validated.confidenceScore,
        humanDecision: 'PENDING',
        lecturerOverrideScore: null,
        lecturerOverrideFeedback: null,
        reviewerId: null,
        reviewerName: null,
        reviewNote: null,
        reviewedAt: null,
        createdAt: ts,
      };
      cs.aiAssessmentReviews!.unshift(review);

      job.status = 'COMPLETED';
      job.completedAt = ts;
      job.outputSummary = {
        reviewId: review.id,
        suggestedScore: validated.suggestedScore,
        confidenceScore: validated.confidenceScore,
      };
      saveDb(db);
      return { job, review };
    } catch (err) {
      job.status = 'FAILED';
      job.completedAt = new Date().toISOString();
      job.errorMessage = err instanceof Error ? err.message : 'AI marking suggestion failed.';
      saveDb(db);
      return { job, review: null };
    }
  },

  decideAiReview(
    actor: AIAssessmentActor,
    reviewId: string,
    input: {
      decision: Exclude<AIHumanDecision, 'PENDING'>;
      overrideScore?: number;
      overrideFeedback?: string;
      reviewNote?: string;
      updatedPrompt?: string;
      updatedTitle?: string;
    }
  ): AIAssessmentReviewRecord {
    const db = getDb();
    const cs = ensureAiState(db);
    const review = cs.aiAssessmentReviews!.find((r) => r.id === reviewId);
    if (!review) {
      throw new AIAssessmentError(404, 'AI review item not found.');
    }

    const validDecisions: ReadonlySet<AIHumanDecision> = new Set([
      'ACCEPTED',
      'EDITED',
      'REJECTED',
      'REFERRED_TO_HUMAN',
    ]);
    if (!validDecisions.has(input.decision)) {
      throw new AIAssessmentError(400, 'Invalid human review decision.');
    }

    const now = new Date().toISOString();
    review.humanDecision = input.decision;
    review.reviewerId = actor.id;
    review.reviewerName = actor.fullName;
    review.reviewNote = (input.reviewNote || '').trim() || `Marked ${input.decision} by lecturer.`;
    review.reviewedAt = now;

    if (review.targetType === 'MARKING_SUGGESTION' && review.markingSubmissionId) {
      if (input.decision === 'ACCEPTED' || input.decision === 'EDITED') {
        const finalScore =
          input.decision === 'EDITED' && input.overrideScore !== undefined
            ? Number(input.overrideScore)
            : Number(review.suggestedScore ?? 0);
        const finalFeedback =
          (input.overrideFeedback || '').trim() ||
          review.suggestedFeedback ||
          'Verified by human marker.';

        review.lecturerOverrideScore = finalScore;
        review.lecturerOverrideFeedback = finalFeedback;

        // Records a lecturer ExamMarkingRecord (still requires independent approval before release)
        examEngineExtensionsService.saveExamMark(actor, {
          markingSubmissionId: review.markingSubmissionId,
          round: 'FIRST',
          manualScore: finalScore,
          feedback: finalFeedback,
          submitForApproval: true,
        });
      }
    } else if (review.targetType === 'QUESTION_DRAFT') {
      const q = cs.questionBank.find((entry) => entry.id === review.targetId);
      if (q) {
        if (input.updatedTitle) q.title = input.updatedTitle.trim();
        if (input.updatedPrompt) q.prompt = input.updatedPrompt.trim();
        if (input.decision === 'ACCEPTED' || input.decision === 'EDITED') {
          q.status = 'UNDER_REVIEW'; // Advances only to human review queue, never directly APPROVED
          q.reviewNotes = `Reviewed by ${actor.fullName}: ${review.reviewNote}`;
        } else if (input.decision === 'REJECTED') {
          q.status = 'ARCHIVED';
          q.reviewNotes = `Rejected by ${actor.fullName}: ${review.reviewNote}`;
        }
        q.updatedAt = now;
      }
    }

    saveDb(db);
    return review;
  },
};
