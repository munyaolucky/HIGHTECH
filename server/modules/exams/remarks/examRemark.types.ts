export type ExamRemarkRequestStatus = 'PENDING' | 'UPHELD' | 'AMENDED';

export interface ExamRemarkRequestRecord {
  id: string;
  markingSubmissionId: string;
  examId: string;
  examTitle: string;
  moduleCode: string;
  studentRegNo: string;
  studentName: string;
  reason: string;
  grounds?: string;
  status: ExamRemarkRequestStatus;
  publishedScoreAtRequest: number;
  publishedTotalMarks: number;
  decisionComment?: string | null;
  amendedManualScore?: number | null;
  decidedById?: string | null;
  decidedByName?: string | null;
  decidedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}
