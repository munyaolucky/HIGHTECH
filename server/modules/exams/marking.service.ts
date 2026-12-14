export interface MarkEntry {
  questionId: string;
  awarded: number;
  max: number;
  markerId: string;
}

export function calculateTotal(marks: MarkEntry[]): number {
  return marks.reduce((sum, m) => sum + m.awarded, 0);
}

export function gradeQuestion(answer: string, correct: string | undefined, maxMarks: number): number {
  if (!correct) return 0;
  return answer.trim().toLowerCase() === correct.trim().toLowerCase() ? maxMarks : 0;
}
