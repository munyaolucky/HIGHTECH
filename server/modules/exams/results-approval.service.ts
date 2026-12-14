export interface ApprovalRecord {
  resultId: string;
  approvedBy: string;
  approvedAt: Date;
  published: boolean;
}

export function approveResult(resultId: string, approvedBy: string): ApprovalRecord {
  return { resultId, approvedBy, approvedAt: new Date(), published: true };
}
