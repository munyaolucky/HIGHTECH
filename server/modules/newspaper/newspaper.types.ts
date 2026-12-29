export type NewspaperArticleStatus =
  | 'DRAFT'
  | 'PENDING_REVIEW'
  | 'CHANGES_REQUESTED'
  | 'APPROVED'
  | 'PUBLISHED'
  | 'REJECTED'
  | 'ARCHIVED';

export type NewspaperSectionType =
  | 'NEWS'
  | 'LEAD_STORY'
  | 'STUDENT_VOICES'
  | 'PHOTO_STORY'
  | 'INTERVIEW'
  | 'ALUMNI';

export type NewspaperSubmissionStatus =
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'CHANGES_REQUESTED'
  | 'APPROVED'
  | 'REJECTED';

export interface NewspaperCategory {
  id: string;
  slug: string;
  name: string;
  description: string;
  order: number;
}

export interface NewspaperAuthor {
  id: string;
  name: string;
  role: string;
  department: string;
  bio: string;
  email: string;
  initials: string;
}

export interface NewspaperArticle {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  excerpt: string;
  bodyParagraphs: string[];
  pullQuote?: string;
  pullQuoteAttribution?: string;
  categorySlug: string;
  section: NewspaperSectionType;
  authorId: string;
  editionId?: string;
  featuredImageUrl: string;
  featuredImageAlt: string;
  featuredImageCaption: string;
  status: NewspaperArticleStatus;
  featuredLead: boolean;
  readTimeMinutes: number;
  viewsCount: number;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  reviewNote?: string;
  tags: string[];
}

export interface NewspaperEdition {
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

export interface NewspaperSubmission {
  id: string;
  title: string;
  categorySlug: string;
  contributorName: string;
  contributorEmail: string;
  contributorRole: 'STUDENT' | 'LECTURER' | 'STAFF' | 'ALUMNI' | 'GUEST';
  departmentOrRegNo: string;
  summary: string;
  bodyText: string;
  status: NewspaperSubmissionStatus;
  reviewNote?: string;
  linkedArticleId?: string;
  submittedAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
}

export interface NewspaperMediaItem {
  id: string;
  title: string;
  url: string;
  altText: string;
  caption: string;
  credit: string;
  categorySlug: string;
  aspectRatio: '16:9' | '4:3' | '3:4';
  uploadedAt: string;
}

export interface NewspaperSubscriber {
  id: string;
  email: string;
  name?: string;
  subscribedAt: string;
  active: boolean;
}

export interface NewspaperAuditEntry {
  id: string;
  actorId: string;
  actorName: string;
  action: string;
  entityType: 'ARTICLE' | 'SUBMISSION' | 'EDITION' | 'CATEGORY' | 'MEDIA' | 'SETTINGS' | 'PUBLICATION' | 'CAMPAIGN';
  entityId: string;
  summary: string;
  note?: string;
  timestamp: string;
}

export type PublicationFolder =
  | 'HIGHTECH_TIMES'
  | 'PUBLICATIONS'
  | 'DOWNLOADS_CENTRE'
  | 'STUDENT_DOCUMENTS'
  | 'STAFF_DOCUMENTS';

export type PublicationCategory =
  | 'NEWSPAPER_EDITION'
  | 'ARTICLE_DOCUMENT'
  | 'PHOTOGRAPH'
  | 'POSTER_ANNOUNCEMENT'
  | 'NEWSLETTER'
  | 'COLLEGE_REPORT'
  | 'CERTIFICATE_PUBLICATION'
  | 'VIDEO_INTERVIEW';

export type PublicationVisibility = 'PUBLIC' | 'STUDENTS_ONLY' | 'INTERNAL_STAFF';

export type PublicationStatus =
  | 'DRAFT'
  | 'PENDING_REVIEW'
  | 'APPROVED'
  | 'PUBLISHED'
  | 'REJECTED'
  | 'ARCHIVED';

export interface PublicationVersion {
  version: number;
  originalFileName: string;
  storagePath: string;
  mimeType: string;
  sizeBytes: number;
  checksumSha256: string;
  scanStatus: 'VERIFIED_CLEAN' | 'QUARANTINED';
  scanSummary: string;
  uploadedBy: string;
  uploadedAt: string;
  changeNote?: string;
}

export interface NewspaperPublication {
  id: string;
  title: string;
  category: PublicationCategory;
  folder: PublicationFolder;
  editionNumber?: string;
  monthLabel?: string;
  year: number;
  description: string;
  coverImageUrl: string;
  authorOrDepartment: string;
  visibility: PublicationVisibility;
  status: PublicationStatus;
  currentVersion: number;
  versions: PublicationVersion[];
  linkedEditionId?: string;
  publishedAt: string | null;
  expiresAt: string | null;
  reviewNote?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  viewsCount: number;
  downloadCount: number;
  createdAt: string;
  updatedAt: string;
}

export type DistributionChannel =
  | 'EMAIL'
  | 'WHATSAPP'
  | 'TELEGRAM'
  | 'SMS'
  | 'FACEBOOK'
  | 'INSTAGRAM';

export type AudienceGroup =
  | 'STUDENTS'
  | 'PARENTS'
  | 'LECTURERS'
  | 'STAFF'
  | 'ALUMNI'
  | 'APPLICANTS'
  | 'PUBLIC_SUBSCRIBERS';

export type CampaignStatus =
  | 'DRAFT'
  | 'PENDING_APPROVAL'
  | 'APPROVED'
  | 'SCHEDULED'
  | 'PROCESSING'
  | 'COMPLETED'
  | 'PARTIAL_FAILURE'
  | 'FAILED';

export interface DistributionTemplate {
  id: string;
  name: string;
  channel: DistributionChannel;
  subject: string;
  body: string;
  updatedAt: string;
}

export interface DistributionDeliveryLog {
  id: string;
  campaignId: string;
  channel: DistributionChannel;
  recipientLabel: string;
  recipientTarget: string;
  status: 'SENT' | 'QUEUED' | 'FAILED' | 'PROVIDER_NOT_CONFIGURED' | 'SKIPPED_NO_CONSENT';
  provider: string;
  externalMessageId?: string;
  error?: string;
  attemptedAt: string;
}

export interface DistributionCampaign {
  id: string;
  title: string;
  publicationId?: string;
  editionId?: string;
  channels: DistributionChannel[];
  audiences: AudienceGroup[];
  subject: string;
  messageBody: string;
  includeSecureLink: boolean;
  includePdfAttachment: boolean;
  status: CampaignStatus;
  scheduledAt: string | null;
  createdBy: string;
  approvedBy?: string;
  approvedAt?: string;
  sentAt?: string;
  idempotencyKey: string;
  recipientCount: number;
  deliveredCount: number;
  failedCount: number;
  notConfiguredCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface NewspaperSettings {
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

export interface NewspaperStoreSlice {
  settings: NewspaperSettings;
  categories: NewspaperCategory[];
  authors: NewspaperAuthor[];
  editions: NewspaperEdition[];
  articles: NewspaperArticle[];
  submissions: NewspaperSubmission[];
  media: NewspaperMediaItem[];
  subscribers: NewspaperSubscriber[];
  auditLogs: NewspaperAuditEntry[];
  publications?: NewspaperPublication[];
  distributionTemplates?: DistributionTemplate[];
  distributionCampaigns?: DistributionCampaign[];
  distributionLogs?: DistributionDeliveryLog[];
}
