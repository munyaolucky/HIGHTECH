export type ExamType = 'online' | 'physical' | 'practical' | 'oral';
export type ExamStatus = 'draft' | 'scheduled' | 'open' | 'closed' | 'marking' | 'approved' | 'published';

export interface Examination {
  id: string;
  courseId: string;
  termId: string;
  title: string;
  type: ExamType;
  totalMarks: number;
  passMark: number;
  durationMinutes: number;
  status: ExamStatus;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ExamAttempt {
  id: string;
  examId: string;
  studentId: string;
  startedAt: Date;
  submittedAt?: Date;
  score?: number;
  status: 'in_progress' | 'submitted' | 'graded' | 'approved';
}

export interface Question {
  id: string;
  questionBankId: string;
  type: 'mcq' | 'short' | 'essay' | 'practical';
  stem: string;
  marks: number;
  options?: string[];
  correctAnswer?: string;
  difficulty: 'easy' | 'medium' | 'hard';
}

export interface QuestionBank {
  id: string;
  courseId: string;
  name: string;
  createdBy: string;
}
