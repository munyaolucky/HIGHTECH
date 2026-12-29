import type { WebsiteContentStatus } from './website.types.ts';

export type ProgrammeVerificationStatus = 'VERIFIED' | 'PENDING_REGISTRAR';

export type ProgrammeLevelLabel =
  | 'Certificate'
  | 'Diploma'
  | 'Higher Diploma'
  | 'Degree'
  | 'Professional'
  | 'Short Course';

export interface ProgrammeIntakeOption {
  month: 'January' | 'May' | 'September' | string;
  label: string;
  isOpen: boolean;
  deadline?: string | null;
}

export interface ProgrammeModuleTerm {
  trimester: string;
  units: {
    code?: string;
    title: string;
    note?: string;
  }[];
}

export interface ProgrammeDocumentItem {
  id: string;
  title: string;
  category: 'Brochure' | 'Fee Structure' | 'Admission Guide' | 'Course Outline' | 'Other';
  url: string;
}

export interface ProgrammeFaqItem {
  question: string;
  answer: string;
}

export interface WebsiteProgrammeRecord {
  id: string;
  code: string;
  slug: string;
  title: string;
  level: ProgrammeLevelLabel;
  nqfLevel: string;
  awardingBody: string;
  departmentId: string | null;
  departmentCode: string;
  departmentName: string;
  campusNames: string[];
  shortDescription: string;
  overview: string;
  duration: string;
  trimesterStructure: string;
  studyModes: string[];
  entryRequirements: string;
  tuitionAmountKes: number | null;
  tuitionDisplay: string;
  otherFeesNote: string;
  intakes: ProgrammeIntakeOption[];
  admissionsOpen: boolean;
  modulesByTerm: ProgrammeModuleTerm[];
  learningOutcomes: string[];
  careerOpportunities: string[];
  documents: ProgrammeDocumentItem[];
  faqs: ProgrammeFaqItem[];
  verificationStatus: ProgrammeVerificationStatus;
  verificationNote: string | null;
  featured: boolean;
  displayOrder: number;
  showOnPublicWebsite: boolean;
  status: WebsiteContentStatus;
  version: number;
  viewCount: number;
  applyClickCount: number;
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

export interface PublicProgrammeSummary {
  id: string;
  code: string;
  slug: string;
  title: string;
  level: ProgrammeLevelLabel;
  nqfLevel: string;
  awardingBody: string;
  departmentId: string | null;
  departmentCode: string;
  departmentName: string;
  campusNames: string[];
  shortDescription: string;
  duration: string;
  trimesterStructure: string;
  studyModes: string[];
  entryRequirements: string;
  tuitionAmountKes: number | null;
  tuitionDisplay: string;
  intakes: ProgrammeIntakeOption[];
  admissionsOpen: boolean;
  verificationStatus: ProgrammeVerificationStatus;
  verificationNote: string | null;
  featured: boolean;
  displayOrder: number;
}

export interface PublicProgrammeDetail extends PublicProgrammeSummary {
  overview: string;
  otherFeesNote: string;
  modulesByTerm: ProgrammeModuleTerm[];
  learningOutcomes: string[];
  careerOpportunities: string[];
  documents: ProgrammeDocumentItem[];
  faqs: ProgrammeFaqItem[];
  seoTitle: string;
  seoDescription: string;
}
