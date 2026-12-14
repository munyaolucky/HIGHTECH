export interface CreateQuestionInput {
  bankId: string;
  type: 'mcq' | 'short' | 'essay' | 'practical';
  stem: string;
  marks: number;
  options?: string[];
  correctAnswer?: string;
  difficulty: 'easy' | 'medium' | 'hard';
}

export interface CreateExamInput {
  courseId: string;
  termId: string;
  title: string;
  type: 'online' | 'physical' | 'practical' | 'oral';
  totalMarks: number;
  passMark: number;
  durationMinutes: number;
}
