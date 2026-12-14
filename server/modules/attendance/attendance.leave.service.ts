import type { LeaveRepository } from './attendance.types';

export class AttendanceLeaveService {
  constructor(private readonly repository: LeaveRepository) {}
  async submit(input: { studentId: string; startDate: string; endDate: string; reason: string; evidenceDocumentId?: string }) {
    if (input.endDate < input.startDate) throw new Error('End date cannot be before start date.');
    if (!input.reason.trim()) throw new Error('A leave reason is required.');
    return this.repository.create({ studentId: input.studentId, startDate: input.startDate, endDate: input.endDate, reason: input.reason.trim(), evidenceDocumentId: input.evidenceDocumentId ?? null });
  }
  async review(input: { requestId: string; decision: 'APPROVED' | 'REJECTED'; reviewerId: string; reason: string; canReview: boolean }) {
    if (!input.canReview) throw new Error('You cannot review leave requests.');
    if (!input.reason.trim()) throw new Error('A review reason is required.');
    const request = await this.repository.getRequest(input.requestId);
    if (!request || request.status !== 'SUBMITTED') throw new Error('This leave request cannot be reviewed.');
    await this.repository.decide({ requestId: input.requestId, decision: input.decision, reviewerId: input.reviewerId, reason: input.reason.trim() });
  }
}
