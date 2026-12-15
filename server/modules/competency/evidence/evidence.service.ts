export interface EvidenceRepository { create(input: any): Promise<{ id: string }>; }
export class EvidenceService {
  constructor(private repo: EvidenceRepository) {}
  async submitEvidence(input: any) {
    if (!input.studentId || !input.title || !input.evidenceType) throw new Error('Invalid evidence');
    return this.repo.create(input);
  }
}
