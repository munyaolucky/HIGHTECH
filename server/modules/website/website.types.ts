export type WebsiteContentStatus =
  | 'DRAFT'
  | 'PENDING_APPROVAL'
  | 'PUBLISHED'
  | 'ARCHIVED';

export const WEBSITE_STAFF_CATEGORIES = [
  'College leadership',
  "Principal's office",
  'Deputy Principal',
  'Registrar',
  'Heads of Departments',
  'Lecturers and trainers',
  'ICT and technical support',
  'Finance and administration',
  'Human Resource',
  'Library staff',
  'Student affairs and welfare',
  'Admissions and marketing',
  'Quality assurance',
  'Examination and certification office',
  'Support and maintenance staff',
] as const;

export type WebsiteStaffCategory = (typeof WEBSITE_STAFF_CATEGORIES)[number];

export interface WebsiteStaffProfileRecord {
  id: string;
  slug: string;
  fullName: string;
  titlePrefix: string | null;
  officialTitle: string;
  positionTitle: string;
  designation: string;
  category: WebsiteStaffCategory;
  primaryDepartmentId: string | null;
  secondaryDepartmentIds: string[];
  photoUrl: string | null;
  biography: string;
  academicQualifications: string[];
  professionalCertifications: string[];
  specializations: string[];
  subjectsTaught: string[];
  publicEmail: string | null;
  officeLocation: string | null;
  officeHours: string | null;
  linkedinUrl: string | null;
  featured: boolean;
  displayOrder: number;
  showOnPublicWebsite: boolean;
  status: WebsiteContentStatus;
  submittedAt: string | null;
  approvedAt: string | null;
  approvedById: string | null;
  approvedByName: string | null;
  publishedAt: string | null;
  archivedAt: string | null;
  updatedById: string;
  updatedByName: string;
  createdAt: string;
  updatedAt: string;
  seoTitle?: string;
  seoDescription?: string;
  // STRICTLY CONFIDENTIAL INTERNAL HR FIELDS — NEVER EXPOSED BY PUBLIC API
  privatePhone?: string;
  personalAddress?: string;
  employmentContractType?: string;
  salaryBandConfidential?: string;
}

export interface WebsiteDepartmentProgrammeItem {
  code: string;
  title: string;
  level: 'Diploma' | 'Certificate' | 'Professional' | 'Short Course';
  duration: string;
  entryRequirements: string;
  studyModes: string[];
  examiningBody: string;
}

export interface WebsiteDepartmentAnnouncement {
  id: string;
  title: string;
  date: string;
  summary: string;
}

export interface WebsiteDepartmentFaq {
  question: string;
  answer: string;
}

export interface WebsiteDepartmentRecord {
  id: string;
  slug: string;
  code: string;
  name: string;
  shortDescription: string;
  overview: string;
  visionMission?: string;
  bannerImageUrl: string | null;
  hodStaffProfileId: string | null;
  contactEmail: string | null;
  officeLocation: string | null;
  campusName: string;
  programmes: WebsiteDepartmentProgrammeItem[];
  facilities: string[];
  learningOutcomes: string[];
  careerOpportunities: string[];
  announcements: WebsiteDepartmentAnnouncement[];
  faqs: WebsiteDepartmentFaq[];
  featured: boolean;
  displayOrder: number;
  showOnPublicWebsite: boolean;
  status: WebsiteContentStatus;
  submittedAt: string | null;
  approvedAt: string | null;
  approvedById: string | null;
  approvedByName: string | null;
  publishedAt: string | null;
  archivedAt: string | null;
  updatedById: string;
  updatedByName: string;
  createdAt: string;
  updatedAt: string;
  seoTitle?: string;
  seoDescription?: string;
}

export interface DepartmentStaffAssignmentRecord {
  id: string;
  departmentId: string;
  staffProfileId: string;
  isHod: boolean;
  roleInDepartment: string;
  isPrimaryDepartment: boolean;
  displayOrder: number;
  assignedById: string;
  assignedAt: string;
}

export interface WebsiteAuditLogRecord {
  id: string;
  entityType:
    | 'STAFF_PROFILE'
    | 'DEPARTMENT'
    | 'ASSIGNMENT'
    | 'HOMEPAGE'
    | 'NEWSLETTER'
    | 'MEDIA_ASSET'
    | 'MEDIA_FOLDER'
    | 'CMS_PAGE'
    | 'CMS_MENU'
    | 'CMS_CONTENT'
    | 'CMS_LIBRARY'
    | 'CMS_SHARE'
    | 'CMS_SETTINGS'
    | 'PROGRAMME_CATALOGUE';
  entityId: string;
  entityLabel: string;
  action: string;
  actorId: string;
  actorName: string;
  actorRole: string;
  detail: string;
  createdAt: string;
}

export type AdmissionWorkflowStatus =
  | 'DRAFT'
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'DOCUMENTS_REQUIRED'
  | 'APPROVED'
  | 'OFFER_SENT'
  | 'OFFER_ACCEPTED'
  | 'REJECTED'
  | 'WITHDRAWN'
  | 'REGISTERED';

export interface AdmissionApplicationRecord {
  id: string;
  applicationNumber: string;
  category?: string;
  applicantName: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  nationalIdOrIndex: string;
  programmeName: string;
  programmeCode?: string;
  departmentName?: string;
  campusName: string;
  intakeName: string;
  studyMode: string;
  meanGrade: string;
  status: AdmissionWorkflowStatus;
  draftToken?: string | null;
  feeVerification?: {
    status: 'PAID' | 'WAIVED' | 'PENDING' | 'FAILED' | 'PARTIAL';
    blocking: boolean;
    amountKes?: number | null;
    reference?: string | null;
    note?: string | null;
    verifiedByName?: string | null;
    verifiedAt?: string | null;
  } | null;
  missingDocumentsNote?: string | null;
  documents: { name: string; status: 'VERIFIED' | 'PENDING' | 'MISSING' }[];
  offerLetterRef?: string | null;
  offerIssuedAt?: string | null;
  offerExpiresAt?: string | null;
  acceptedAt?: string | null;
  reviewedByName?: string | null;
  approvedByName?: string | null;
  rejectionReason?: string | null;
  withdrawalReason?: string | null;
  waiverReason?: string | null;
  reviewHistory?: {
    id: string;
    fromStatus: AdmissionWorkflowStatus;
    toStatus: AdmissionWorkflowStatus;
    actorId: string;
    actorName: string;
    note?: string | null;
    timestamp: string;
  }[];
  generatedStudentRegNo?: string | null;
  linkedStudentId?: string | null;
  referralCode?: string | null;
  submittedAt: string;
  updatedAt: string;
}

export type WebsiteMediaKind =
  | 'IMAGE'
  | 'VIDEO'
  | 'DOCUMENT'
  | 'EBOOK'
  | 'AUDIO'
  | 'ARCHIVE';

export type WebsiteMediaVisibility =
  | 'PUBLIC'
  | 'STUDENTS_ONLY'
  | 'INTERNAL_STAFF';

export type WebsiteMediaFolderKey =
  | 'GENERAL'
  | 'HOMEPAGE'
  | 'BANNERS'
  | 'IMAGES'
  | 'VIDEOS'
  | 'DOCUMENTS'
  | 'EBOOKS'
  | 'NEWSPAPERS'
  | 'EVENTS'
  | 'COURSES'
  | 'GALLERY'
  | 'DOWNLOADS'
  | 'AUDIO';

export interface WebsiteMediaFolderRecord {
  id: string;
  key: string;
  name: string;
  description: string;
  isSystem: boolean;
  createdById: string;
  createdByName: string;
  createdAt: string;
}

export interface WebsiteMediaVersion {
  version: number;
  originalFileName: string;
  storagePath: string;
  mimeType: string;
  extension: string;
  sizeBytes: number;
  checksumSha256: string;
  scanStatus: 'VERIFIED_CLEAN' | 'QUARANTINED';
  scanSummary: string;
  changeNote: string;
  uploadedById: string;
  uploadedByName: string;
  uploadedAt: string;
}

export interface WebsiteMediaAssetRecord {
  id: string;
  title: string;
  description: string;
  category: string;
  kind: WebsiteMediaKind;
  folderId: string;
  folderKey: string;
  tags: string[];
  placement: string;
  coverImageUrl: string | null;
  visibility: WebsiteMediaVisibility;
  allowDownload: boolean;
  status: WebsiteContentStatus;
  seoTitle: string;
  seoDescription: string;
  scheduledPublishAt: string | null;
  publishedAt: string | null;
  approvedAt: string | null;
  approvedById: string | null;
  approvedByName: string | null;
  archivedAt: string | null;
  reviewNote: string | null;
  currentVersion: number;
  versions: WebsiteMediaVersion[];
  viewsCount: number;
  downloadCount: number;
  updatedById: string;
  updatedByName: string;
  createdAt: string;
  updatedAt: string;
}

export type WebsiteMediaAssociationEntityType =
  | 'DEPARTMENT'
  | 'PROGRAMME'
  | 'EVENT'
  | 'NEWS'
  | 'ANNOUNCEMENT'
  | 'PAGE';

export interface WebsiteMediaAssociationRecord {
  id: string;
  mediaId: string;
  entityType: WebsiteMediaAssociationEntityType;
  entityId: string;
  usage: string;
  displayOrder: number;
  createdById: string;
  createdByName: string;
  createdAt: string;
}

export type WebsiteCmsSectionType =
  | 'HERO'
  | 'RICH_TEXT'
  | 'MEDIA_GRID'
  | 'DOCUMENT_LIST'
  | 'FAQ'
  | 'CALL_TO_ACTION';

export interface WebsiteCmsPageSection {
  id: string;
  type: WebsiteCmsSectionType;
  heading: string;
  body: string;
  ctaLabel: string;
  ctaHref: string;
  mediaAssetIds: string[];
  displayOrder: number;
  visible: boolean;
}

export interface WebsiteCmsRevisionSnapshot {
  version: number;
  summary: string;
  actorName: string;
  createdAt: string;
  title: string;
  body?: string;
}

export interface WebsiteCmsPageRecord {
  id: string;
  slug: string;
  title: string;
  summary: string;
  sections: WebsiteCmsPageSection[];
  seoTitle: string;
  seoDescription: string;
  visibility: WebsiteMediaVisibility;
  status: WebsiteContentStatus;
  scheduledPublishAt: string | null;
  publishedAt: string | null;
  approvedByName: string | null;
  currentVersion: number;
  revisions: WebsiteCmsRevisionSnapshot[];
  updatedById: string;
  updatedByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface WebsiteCmsNavItemRecord {
  id: string;
  label: string;
  href: string;
  group: 'HEADER' | 'FOOTER' | 'PORTAL';
  displayOrder: number;
  visible: boolean;
  openInNewTab: boolean;
  updatedAt: string;
}

export type WebsiteCmsContentType =
  | 'NEWS'
  | 'BLOG'
  | 'VIDEO'
  | 'GALLERY_ALBUM'
  | 'EVENT';

export interface WebsiteCmsContentRecord {
  id: string;
  type: WebsiteCmsContentType;
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  coverImageUrl: string | null;
  externalMediaUrl: string | null;
  mediaAssetIds: string[];
  authorName: string;
  department: string;
  tags: string[];
  eventDate: string | null;
  eventVenue: string | null;
  featured: boolean;
  visibility: WebsiteMediaVisibility;
  status: WebsiteContentStatus;
  seoTitle: string;
  seoDescription: string;
  scheduledPublishAt: string | null;
  publishedAt: string | null;
  approvedByName: string | null;
  viewsCount: number;
  currentVersion: number;
  revisions: WebsiteCmsRevisionSnapshot[];
  updatedById: string;
  updatedByName: string;
  createdAt: string;
  updatedAt: string;
}

export type WebsiteCmsLibraryCategory =
  | 'EBOOK'
  | 'NEWSPAPER'
  | 'MAGAZINE'
  | 'REPORT'
  | 'HANDBOOK'
  | 'PROSPECTUS';

export interface WebsiteCmsLibraryItemRecord {
  id: string;
  title: string;
  category: WebsiteCmsLibraryCategory;
  description: string;
  authorOrDepartment: string;
  issueRef: string;
  year: number;
  coverImageUrl: string | null;
  mediaAssetId: string | null;
  externalUrl: string | null;
  tags: string[];
  featured: boolean;
  visibility: WebsiteMediaVisibility;
  allowDownload: boolean;
  status: WebsiteContentStatus;
  seoTitle: string;
  seoDescription: string;
  scheduledPublishAt: string | null;
  publishedAt: string | null;
  approvedByName: string | null;
  viewsCount: number;
  downloadCount: number;
  updatedById: string;
  updatedByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface WebsiteCmsShareLogRecord {
  id: string;
  channel: 'EMAIL' | 'WHATSAPP' | 'TELEGRAM' | 'X' | 'LINKEDIN' | 'FACEBOOK';
  entityType: 'PAGE' | 'CONTENT' | 'LIBRARY_ITEM' | 'MEDIA_ASSET';
  entityId: string;
  entityTitle: string;
  shareUrl: string;
  mode: 'SHARE_LINK_GENERATED' | 'PROVIDER_NOT_CONFIGURED';
  actorName: string;
  createdAt: string;
}

export interface WebsiteCmsUploadLimitConfig {
  imagesMb: number;
  pdfsMb: number;
  officeMb: number;
  ebooksMb: number;
  audioMb: number;
  videosMb: number;
}


