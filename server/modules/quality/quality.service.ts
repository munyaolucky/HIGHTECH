export interface QualityRepository {
  createAccreditation(input: any): Promise<{ id: string }>;
  listAccreditations(): Promise<any[]>;
  createCompliance(input: any): Promise<{ id: string }>;
  listCompliance(): Promise<any[]>;
  createFinding(input: any): Promise<{ id: string }>;
  listFindings(): Promise<any[]>;
  resolveFinding(id: string, action: string): Promise<any>;
}

export class QualityService {
  constructor(private repo: QualityRepository) {}

  async createAccreditation(input: any) {
    if (!input.institutionId || !input.awardingBodyId || !input.programmeId) throw new Error('Invalid accreditation');
    return this.repo.createAccreditation(input);
  }

  async listAccreditations() { return this.repo.listAccreditations(); }

  async createCompliance(input: any) {
    if (!input.institutionId || !input.standard || !input.requirement) throw new Error('Invalid compliance check');
    return this.repo.createCompliance(input);
  }

  async listCompliance() { return this.repo.listCompliance(); }

  async createFinding(input: any) {
    if (!input.severity || !input.description) throw new Error('Invalid finding');
    return this.repo.createFinding(input);
  }

  async listFindings() { return this.repo.listFindings(); }

  async resolveFinding(id: string, action: string) {
    if (!id || !action) throw new Error('Invalid resolution');
    return this.repo.resolveFinding(id, action);
  }
}
