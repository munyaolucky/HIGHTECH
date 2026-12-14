import { CatalogueValidationError } from './academic-catalogue.validation';

export interface CreditTransferRepository {
  findStudent(studentId: string): Promise<boolean>;
  findPublishedCurriculum(curriculumVersionId: string): Promise<boolean>;
  createRequest(input: { studentId: string; programmeId: string; curriculumVersionId: string; submittedBy: string }): Promise<{ id: string }>;
  findRequest(id: string): Promise<{ id: string; status: string } | null>;
  decide(input: { requestId: string; itemId: string; decision: 'APPROVED' | 'REJECTED'; reason: string; reviewerId: string }): Promise<void>;
  finalise(input: { requestId: string; approverId: string }): Promise<void>;
}

export class CreditTransferService {
  constructor(private readonly repository: CreditTransferRepository) {}
  async submit(input: { studentId: string; programmeId: string; curriculumVersionId: string; actorId: string }) {
    const student = await this.repository.findStudent(input.studentId);
    if (!student) throw new CatalogueValidationError('Student was not found.', 'STUDENT_NOT_FOUND');
    const curriculum = await this.repository.findPublishedCurriculum(input.curriculumVersionId);
    if (!curriculum) throw new CatalogueValidationError('The target curriculum is not published.', 'CURRICULUM_NOT_PUBLISHED');
    return this.repository.createRequest({ studentId: input.studentId, programmeId: input.programmeId, curriculumVersionId: input.curriculumVersionId, submittedBy: input.actorId });
  }
  async reviewItem(input: { requestId: string; itemId: string; decision: 'APPROVED' | 'REJECTED'; reason: string; reviewerId: string; canReview: boolean }) {
    if (!input.canReview) throw new CatalogueValidationError('You cannot review credit transfers.', 'CREDIT_REVIEW_FORBIDDEN');
    if (!input.reason.trim()) throw new CatalogueValidationError('A reason is required for the decision.', 'DECISION_REASON_REQUIRED');
    const request = await this.repository.findRequest(input.requestId);
    if (!request || request.status !== 'UNDER_REVIEW') throw new CatalogueValidationError('This credit-transfer request is not under review.', 'REQUEST_NOT_REVIEWABLE');
    await this.repository.decide({ requestId: input.requestId, itemId: input.itemId, decision: input.decision, reason: input.reason.trim(), reviewerId: input.reviewerId });
  }
  async approveRequest(input: { requestId: string; approverId: string; canApprove: boolean }) {
    if (!input.canApprove) throw new CatalogueValidationError('You cannot approve credit transfers.', 'CREDIT_APPROVAL_FORBIDDEN');
    await this.repository.finalise({ requestId: input.requestId, approverId: input.approverId });
  }
}
