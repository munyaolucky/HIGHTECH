export type QuestionDifficulty = "BEGINNER" | "INTERMEDIATE" | "ADVANCED";
import type { QuestionType } from "./assessment.types";

export interface QuestionBankItem { id: string; questionCode: string; curriculumUnitId: string; topic: string; subtopic?: string; type: QuestionType; difficulty: QuestionDifficulty; questionText: string; marks: number; options?: Array<{ id: string; text: string; }>; answerKey?: { acceptedOptionIds?: string[]; acceptedTextAnswers?: string[]; numericalAnswer?: number; tolerance?: number; markingGuide?: string; }; version: number; status: "DRAFT" | "UNDER_REVIEW" | "APPROVED" | "ARCHIVED"; createdBy: string; approvedBy?: string; }
