export type QuestionType = 'mcq' | 'short' | 'essay' | 'practical';
export type Difficulty = 'easy' | 'medium' | 'hard';

export interface QuestionBankEntry {
  id: string;
  bankId: string;
  type: QuestionType;
  stem: string;
  marks: number;
  options?: string[];
  correctAnswer?: string;
  difficulty: Difficulty;
  createdBy: string;
  createdAt: Date;
}
