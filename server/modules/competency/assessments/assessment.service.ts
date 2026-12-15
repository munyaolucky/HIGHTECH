export interface AssessmentRepository { create(input: any): Promise<{ id: string }>; findById(id: string): Promise<any | null>; submit(id: string): Promise<void>; }
export class AssessmentService {
  constructor(private repo: AssessmentRepository) {}
  async createAssessment(input: any) {
    if (!input.planId || !input.studentId || !input.assessorId) throw new Error('Invalid assessment');
    return this.repo.create(input);
  }
  async submitAssessment(id: string) {
    const assessment = await this.repo.findById(id);
    if (!assessment) throw new Error('Assessment not found');
    await this.repo.submit(id);
  }
}
