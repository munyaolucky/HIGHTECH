export interface FrameworkRepository { create(input: any): Promise<{ id: string }>; findById(id: string): Promise<any | null>; list(): Promise<any[]>; }
export class FrameworkService {
  constructor(private repo: FrameworkRepository) {}
  async createFramework(input: any) {
    if (!input.code || !input.name || !input.version) throw new Error('Invalid framework');
    return this.repo.create(input);
  }
  async listFrameworks() { return this.repo.list(); }
}
