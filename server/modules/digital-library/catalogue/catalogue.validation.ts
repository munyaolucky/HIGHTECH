export interface CreateLibraryResourceInput {
  resourceCode: string;
  title: string;
  resourceType: string;
  description?: string;
  isbn?: string;
  issn?: string;
  publicationYear?: number;
  language?: string;
  keywords?: string[];
}

export function validateCreateLibraryResource(input: CreateLibraryResourceInput): string[] {
  const errors: string[] = [];
  if (!input.resourceCode || input.resourceCode.length < 2 || input.resourceCode.length > 80) errors.push('invalid resource code');
  if (!input.title || input.title.length < 2 || input.title.length > 500) errors.push('invalid title');
  const allowed = ['BOOK','EBOOK','JOURNAL','ARTICLE','THESIS','DISSERTATION','PROJECT','REPORT','VIDEO','AUDIO','OTHER'];
  if (!allowed.includes(input.resourceType)) errors.push('invalid resource type');
  return errors;
}
