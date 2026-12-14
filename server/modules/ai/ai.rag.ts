export interface KnowledgeSource {
  documentId: string;
  title: string;
  version?: string;
  chunkId: string;
  content: string;
  similarity: number;
}

export interface KnowledgeSearchRequest {
  query: string;
  userId: string;
  role: string;
  module: string;
  departmentId?: string;
  programmeId?: string;
  limit?: number;
}

export interface KnowledgeRepository {
  search(request: KnowledgeSearchRequest): Promise<KnowledgeSource[]>;
}

export class AIRetrievalService {
  constructor(private repository: KnowledgeRepository) {}

  async retrieve(request: KnowledgeSearchRequest): Promise<KnowledgeSource[]> {
    const sources = await this.repository.search({
      ...request,
      limit: Math.min(request.limit ?? 5, 10),
    });
    return sources.filter((source) => source.similarity >= 0.7);
  }

  buildContext(sources: KnowledgeSource[]): string {
    return sources
      .map((source, index) => [
        `[SOURCE ${index + 1}]`,
        `Document: ${source.title}`,
        `Version: ${source.version ?? 'Unspecified'}`,
        `Content: ${source.content}`,
      ].join('\n'))
      .join('\n\n');
  }
}
