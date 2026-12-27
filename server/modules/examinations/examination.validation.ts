export type ExaminationMode = 'ONLINE' | 'PHYSICAL' | 'PRACTICAL' | 'ORAL' | 'HYBRID';

export type QuestionType =
  | 'SINGLE_CHOICE'
  | 'MULTIPLE_CHOICE'
  | 'TRUE_FALSE'
  | 'SHORT_ANSWER'
  | 'ESSAY';

export type QuestionDifficulty = 'EASY' | 'MEDIUM' | 'HARD';

export interface CreateExaminationInput {
  title: string;
  unitId: string;
  academicYearId: string;
  semesterId: string;
  mode: ExaminationMode;
  startAt: string;
  endAt: string;
  durationMinutes: number;
  totalMarks: number;
  passMarks: number;
  venue?: string;
}

export interface MarkEntryInput {
  awardedMarks: number;
  feedback?: string;
}

export interface QuestionOptionInput {
  label: string;
  text: string;
  isCorrect: boolean;
}

export interface QuestionInput {
  type: QuestionType;
  question: string;
  marks: number;
  difficulty: QuestionDifficulty;
  options?: QuestionOptionInput[];
}

export type ValidationResult<T> =
  | { valid: true; value: T }
  | { valid: false; message: string };

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_REGEX.test(value);
}

const VALID_MODES: readonly ExaminationMode[] = [
  'ONLINE',
  'PHYSICAL',
  'PRACTICAL',
  'ORAL',
  'HYBRID',
];

const VALID_QUESTION_TYPES: readonly QuestionType[] = [
  'SINGLE_CHOICE',
  'MULTIPLE_CHOICE',
  'TRUE_FALSE',
  'SHORT_ANSWER',
  'ESSAY',
];

const VALID_DIFFICULTIES: readonly QuestionDifficulty[] = ['EASY', 'MEDIUM', 'HARD'];

export function validateCreateExamination(
  input: unknown
): ValidationResult<CreateExaminationInput> {
  if (!input || typeof input !== 'object') {
    return { valid: false, message: 'Invalid examination data.' };
  }

  const data = input as Record<string, unknown>;

  if (
    typeof data.title !== 'string' ||
    data.title.trim().length < 3 ||
    data.title.trim().length > 200
  ) {
    return { valid: false, message: 'Enter a valid examination title.' };
  }

  if (!isUuid(data.unitId) || !isUuid(data.academicYearId) || !isUuid(data.semesterId)) {
    return { valid: false, message: 'Invalid academic reference.' };
  }

  if (typeof data.mode !== 'string' || !VALID_MODES.includes(data.mode as ExaminationMode)) {
    return { valid: false, message: 'Invalid examination mode.' };
  }

  const start = new Date(String(data.startAt));
  const end = new Date(String(data.endAt));

  if (
    !Number.isFinite(start.getTime()) ||
    !Number.isFinite(end.getTime()) ||
    end.getTime() <= start.getTime()
  ) {
    return { valid: false, message: 'Invalid examination schedule.' };
  }

  if (
    typeof data.durationMinutes !== 'number' ||
    !Number.isInteger(data.durationMinutes) ||
    data.durationMinutes < 1 ||
    data.durationMinutes > 1440
  ) {
    return { valid: false, message: 'Invalid examination duration.' };
  }

  if (
    typeof data.totalMarks !== 'number' ||
    !Number.isFinite(data.totalMarks) ||
    data.totalMarks <= 0 ||
    data.totalMarks > 100000
  ) {
    return { valid: false, message: 'Invalid total marks.' };
  }

  if (
    typeof data.passMarks !== 'number' ||
    !Number.isFinite(data.passMarks) ||
    data.passMarks < 0 ||
    data.passMarks > data.totalMarks
  ) {
    return { valid: false, message: 'Invalid pass marks.' };
  }

  return {
    valid: true,
    value: {
      title: data.title.trim(),
      unitId: data.unitId,
      academicYearId: data.academicYearId,
      semesterId: data.semesterId,
      mode: data.mode as ExaminationMode,
      startAt: start.toISOString(),
      endAt: end.toISOString(),
      durationMinutes: data.durationMinutes,
      totalMarks: data.totalMarks,
      passMarks: data.passMarks,
      venue: typeof data.venue === 'string' ? data.venue.trim().slice(0, 250) : undefined,
    },
  };
}

export function validateMarkEntry(
  input: unknown,
  maximumMarks: number
): ValidationResult<MarkEntryInput> {
  if (!input || typeof input !== 'object') {
    return { valid: false, message: 'Invalid marking data.' };
  }

  const data = input as Record<string, unknown>;
  const marks = data.awardedMarks;

  if (
    typeof marks !== 'number' ||
    !Number.isFinite(marks) ||
    marks < 0 ||
    marks > maximumMarks
  ) {
    return {
      valid: false,
      message: 'Awarded marks are outside the permitted range.',
    };
  }

  if (data.feedback !== undefined && typeof data.feedback !== 'string') {
    return { valid: false, message: 'Invalid feedback.' };
  }

  return {
    valid: true,
    value: {
      awardedMarks: marks,
      feedback: typeof data.feedback === 'string' ? data.feedback.trim().slice(0, 5000) : undefined,
    },
  };
}

export function validateQuestion(input: unknown): ValidationResult<QuestionInput> {
  if (!input || typeof input !== 'object') {
    return { valid: false, message: 'Invalid question data.' };
  }

  const data = input as Record<string, unknown>;

  if (
    typeof data.type !== 'string' ||
    !VALID_QUESTION_TYPES.includes(data.type as QuestionType)
  ) {
    return { valid: false, message: 'Unsupported question type.' };
  }

  if (
    typeof data.question !== 'string' ||
    data.question.trim().length < 2 ||
    data.question.length > 20000
  ) {
    return { valid: false, message: 'Enter a valid question.' };
  }

  if (
    typeof data.marks !== 'number' ||
    !Number.isFinite(data.marks) ||
    data.marks <= 0 ||
    data.marks > 10000
  ) {
    return { valid: false, message: 'Invalid question marks.' };
  }

  if (
    typeof data.difficulty !== 'string' ||
    !VALID_DIFFICULTIES.includes(data.difficulty as QuestionDifficulty)
  ) {
    return { valid: false, message: 'Invalid question difficulty.' };
  }

  const choiceTypes: readonly QuestionType[] = [
    'SINGLE_CHOICE',
    'MULTIPLE_CHOICE',
    'TRUE_FALSE',
  ];

  const rawOptions = Array.isArray(data.options) ? data.options : [];
  const normalizedOptions: QuestionOptionInput[] = [];

  if (choiceTypes.includes(data.type as QuestionType)) {
    const expectedCount = data.type === 'TRUE_FALSE' ? 2 : undefined;

    if (
      rawOptions.length < 2 ||
      rawOptions.length > 10 ||
      (expectedCount !== undefined && rawOptions.length !== expectedCount)
    ) {
      return { valid: false, message: 'Invalid number of answer options.' };
    }

    let correctCount = 0;
    for (let i = 0; i < rawOptions.length; i += 1) {
      const opt = rawOptions[i] as Record<string, unknown> | null;
      if (
        !opt ||
        typeof opt.text !== 'string' ||
        !opt.text.trim() ||
        typeof opt.isCorrect !== 'boolean'
      ) {
        return { valid: false, message: 'An answer option is invalid.' };
      }
      if (opt.isCorrect) correctCount += 1;
      normalizedOptions.push({
        label:
          typeof opt.label === 'string' && opt.label.trim()
            ? opt.label.trim().slice(0, 20)
            : String.fromCharCode(65 + i),
        text: opt.text.trim().slice(0, 2000),
        isCorrect: opt.isCorrect,
      });
    }

    if (
      (data.type === 'SINGLE_CHOICE' || data.type === 'TRUE_FALSE') &&
      correctCount !== 1
    ) {
      return {
        valid: false,
        message: 'Single-choice questions require exactly one correct answer.',
      };
    }

    if (data.type === 'MULTIPLE_CHOICE' && correctCount < 1) {
      return { valid: false, message: 'Select at least one correct answer.' };
    }
  }

  return {
    valid: true,
    value: {
      type: data.type as QuestionType,
      question: data.question.trim(),
      marks: data.marks,
      difficulty: data.difficulty as QuestionDifficulty,
      options: choiceTypes.includes(data.type as QuestionType) ? normalizedOptions : undefined,
    },
  };
}
