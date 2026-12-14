export interface OnlineExamSession {
  examId: string;
  studentId: string;
  startedAt: Date;
  answers: Record<string, string>;
}

export function startSession(examId: string, studentId: string): OnlineExamSession {
  return { examId, studentId, startedAt: new Date(), answers: {} };
}
