export interface PublicNewspaperCategory {
  id: string;
  slug: string;
  name: string;
  description: string;
  order: number;
  count?: number;
}

export interface PublicNewspaperAuthor {
  id: string;
  name: string;
  role: string;
  department: string;
  bio: string;
  email: string;
  initials: string;
}

export interface PublicNewspaperEdition {
  id: string;
  issueNumber: string;
  title: string;
  monthLabel: string;
  year: number;
  volume: string;
  summary: string;
  coverImageUrl: string;
  coverImageAlt: string;
  highlights: string[];
  publishedAt: string;
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  downloadCount: number;
}

export interface PublicNewspaperArticle {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  excerpt: string;
  bodyParagraphs: string[];
  pullQuote?: string;
  pullQuoteAttribution?: string;
  categorySlug: string;
  section: 'NEWS' | 'LEAD_STORY' | 'STUDENT_VOICES' | 'PHOTO_STORY' | 'INTERVIEW' | 'ALUMNI';
  authorId: string;
  editionId?: string;
  featuredImageUrl: string;
  featuredImageAlt: string;
  featuredImageCaption: string;
  status: string;
  featuredLead: boolean;
  readTimeMinutes: number;
  viewsCount: number;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  reviewNote?: string;
  tags: string[];
  author: PublicNewspaperAuthor;
  category: PublicNewspaperCategory;
  edition?: { id: string; issueNumber: string; title: string; monthLabel: string } | null;
}

export interface NewspaperSettingsDTO {
  publicationName: string;
  tagline: string;
  institutionName: string;
  currentVolume: string;
  nextIssuePrefix: string;
  editorialEmail: string;
  newsletterEnabled: boolean;
  submissionsEnabled: boolean;
  printerNotice: string;
}

export interface FrontpageData {
  settings: NewspaperSettingsDTO;
  edition: PublicNewspaperEdition | null;
  archives: PublicNewspaperEdition[];
  categories: PublicNewspaperCategory[];
  leadStory: PublicNewspaperArticle | null;
  latestNews: PublicNewspaperArticle[];
  studentVoices: PublicNewspaperArticle[];
  photoStories: PublicNewspaperArticle[];
  interviews: PublicNewspaperArticle[];
  alumniStories: PublicNewspaperArticle[];
  totalPublished: number;
}

export interface ArticleDetailData {
  settings: NewspaperSettingsDTO;
  article: PublicNewspaperArticle;
  relatedStories: PublicNewspaperArticle[];
}

export function formatNewspaperDate(iso: string | null | undefined): string {
  if (!iso) return 'January 2027';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'January 2027';
  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function getArticlePath(article: Pick<PublicNewspaperArticle, 'categorySlug' | 'slug'>): string {
  return `/news/${encodeURIComponent(article.categorySlug)}/${encodeURIComponent(article.slug)}`;
}

export function getEditionPdfUrl(editionId: string): string {
  return `/api/newspaper/public/editions/${encodeURIComponent(editionId)}/pdf`;
}

export function getArticlePdfUrl(categorySlug: string, slug: string): string {
  return `/api/newspaper/public/articles/${encodeURIComponent(categorySlug)}/${encodeURIComponent(slug)}/pdf`;
}

export async function fetchFrontpage(): Promise<FrontpageData> {
  const res = await fetch('/api/newspaper/public/frontpage');
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.error || 'Could not load HIGHTECH TIMES.');
  }
  return json.data as FrontpageData;
}

export async function fetchFilteredArticles(params: {
  q?: string;
  category?: string;
  section?: string;
  editionId?: string;
}): Promise<PublicNewspaperArticle[]> {
  const qs = new URLSearchParams();
  if (params.q?.trim()) qs.set('q', params.q.trim());
  if (params.category && params.category !== 'all') qs.set('category', params.category);
  if (params.section) qs.set('section', params.section);
  if (params.editionId) qs.set('editionId', params.editionId);
  const res = await fetch(`/api/newspaper/public/articles?${qs.toString()}`);
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.error || 'Could not search articles.');
  }
  return json.data.articles as PublicNewspaperArticle[];
}

export async function fetchArticleDetail(category: string, slug: string): Promise<ArticleDetailData> {
  const res = await fetch(
    `/api/newspaper/public/articles/${encodeURIComponent(category)}/${encodeURIComponent(slug)}`,
  );
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.error || 'Article not found.');
  }
  return json.data as ArticleDetailData;
}

export async function subscribeNewsletter(email: string, name?: string): Promise<{ message: string; alreadySubscribed?: boolean }> {
  const res = await fetch('/api/newspaper/public/subscribe', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, name }),
  });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.error || 'Unable to subscribe.');
  }
  return json;
}

export async function submitPublicStory(payload: {
  title: string;
  categorySlug: string;
  contributorName: string;
  contributorEmail: string;
  contributorRole: 'STUDENT' | 'LECTURER' | 'STAFF' | 'ALUMNI' | 'GUEST';
  departmentOrRegNo: string;
  summary: string;
  bodyText: string;
}): Promise<{ message: string }> {
  const res = await fetch('/api/newspaper/public/submissions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.error || 'Unable to submit story.');
  }
  return json;
}

export interface PublicPublicationDTO {
  id: string;
  title: string;
  category: string;
  folder: string;
  editionNumber?: string;
  monthLabel?: string;
  year: number;
  description: string;
  coverImageUrl: string;
  authorOrDepartment: string;
  visibility: 'PUBLIC' | 'STUDENTS_ONLY' | 'INTERNAL_STAFF';
  status: string;
  currentVersion: number;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  publishedAt: string | null;
  expiresAt: string | null;
  viewsCount: number;
  downloadCount: number;
  viewUrl: string;
  downloadUrl: string;
}

export async function fetchPublicPublications(): Promise<PublicPublicationDTO[]> {
  const res = await fetch('/api/newspaper/public/publications');
  const json = await res.json();
  if (!res.ok || !json.success) {
    throw new Error(json.error || 'Could not load digital publications.');
  }
  return (json.data?.publications ?? []) as PublicPublicationDTO[];
}

