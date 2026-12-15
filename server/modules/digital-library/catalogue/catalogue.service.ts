export interface CatalogueRepository {
  create(input: any): Promise<{ id: string }>;
  findByCode(code: string): Promise<any | null>;
  list(filters: any): Promise<any[]>;
}
export class CatalogueService {
  constructor(private repository: CatalogueRepository) {}
  async createResource(input: any) {
    const existing = await this.repository.findByCode(input.resourceCode);
    if (existing) throw new Error('Duplicate resource code');
    return this.repository.create(input);
  }
  async listResources(filters: any) { return this.repository.list(filters); }
}
