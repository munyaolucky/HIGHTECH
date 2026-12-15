export interface CareerRepository {
  createPathway(input: any): Promise<{ id: string }>;
  listPathways(): Promise<any[]>;
  createMentorship(input: any): Promise<{ id: string }>;
  listMentorships(): Promise<any[]>;
  createPortfolio(input: any): Promise<{ id: string }>;
  getPortfolio(userId: string): Promise<any | null>;
  createJob(input: any): Promise<{ id: string }>;
  listJobs(): Promise<any[]>;
  applyJob(input: any): Promise<{ id: string }>;
}

export class CareerService {
  constructor(private repo: CareerRepository) {}

  async createPathway(input: any) {
    if (!input.name || !input.description) throw new Error('Invalid pathway');
    return this.repo.createPathway(input);
  }

  async listPathways() { return this.repo.listPathways(); }

  async requestMentorship(input: any) {
    if (!input.menteeId || !input.goals?.length) throw new Error('Invalid mentorship request');
    return this.repo.createMentorship(input);
  }

  async listMentorships() { return this.repo.listMentorships(); }

  async createPortfolio(input: any) {
    if (!input.userId || !input.title) throw new Error('Invalid portfolio');
    return this.repo.createPortfolio(input);
  }

  async getPortfolio(userId: string) { return this.repo.getPortfolio(userId); }

  async postJob(input: any) {
    if (!input.title || !input.employer) throw new Error('Invalid job posting');
    return this.repo.createJob(input);
  }

  async listJobs() { return this.repo.listJobs(); }

  async applyForJob(input: any) {
    if (!input.jobId || !input.applicantId) throw new Error('Invalid application');
    return this.repo.applyJob(input);
  }
}
