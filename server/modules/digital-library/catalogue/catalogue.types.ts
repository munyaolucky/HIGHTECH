export interface LibraryResource { id: string; resourceCode: string; title: string; resourceType: string; status: string; departmentId?: string; }
export interface CreateLibraryResourceInput { resourceCode: string; title: string; resourceType: string; description?: string; isbn?: string; issn?: string; publicationYear?: number; language?: string; keywords?: string[]; }
