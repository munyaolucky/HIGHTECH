export const LEAD_STATUSES = [
  'NEW',
  'CONTACTED',
  'INTERESTED',
  'FOLLOW_UP',
  'APPLIED',
  'ADMITTED',
  'ENROLLED',
  'NOT_INTERESTED',
  'LOST',
] as const;

export type LeadStatus = (typeof LEAD_STATUSES)[number];
export const LEAD_PRIORITIES = ['LOW', 'NORMAL', 'HIGH', 'URGENT'] as const;
export type LeadPriority = (typeof LEAD_PRIORITIES)[number];

export const LEAD_SOURCES = [
  'WEBSITE',
  'REFERRAL',
  'WHATSAPP',
  'FACEBOOK',
  'INSTAGRAM',
  'TIKTOK',
  'WALK_IN',
  'PHONE',
  'EMAIL',
  'OPEN_DAY',
  'SCHOOL_VISIT',
  'EVENT',
  'AGENT',
  'OTHER',
] as const;
export type LeadSource = (typeof LEAD_SOURCES)[number];

export const INTERACTION_TYPES = ['CALL', 'WHATSAPP', 'EMAIL', 'SMS', 'MEETING', 'CAMPUS_VISIT', 'NOTE'] as const;
export type InteractionType = (typeof INTERACTION_TYPES)[number];
export const INTERACTION_DIRECTIONS = ['INBOUND', 'OUTBOUND'] as const;
export type InteractionDirection = (typeof INTERACTION_DIRECTIONS)[number];
export const FOLLOWUP_STATUSES = ['PENDING', 'COMPLETED', 'CANCELLED'] as const;
export type FollowUpStatus = (typeof FOLLOWUP_STATUSES)[number];
export const CAMPAIGN_STATUSES = ['DRAFT', 'ACTIVE', 'PAUSED', 'COMPLETED'] as const;
export type CampaignStatus = (typeof CAMPAIGN_STATUSES)[number];

export interface RecruitmentCampaignRecord {
  id: string;
  name: string;
  campaignCode: string;
  description: string | null;
  source: LeadSource;
  medium: string | null;
  startDate: string | null;
  endDate: string | null;
  status: CampaignStatus;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
  leadCount?: number;
  admittedCount?: number;
  enrolledCount?: number;
}

export interface RecruitmentLeadRecord {
  id: string;
  leadNumber: string;
  firstName: string;
  middleName: string | null;
  lastName: string;
  email: string | null;
  phone: string;
  alternativePhone: string | null;
  county: string | null;
  town: string | null;
  preferredCourse: string | null;
  preferredIntake: string | null;
  educationLevel: string | null;
  source: LeadSource;
  campaignId: string | null;
  campaignName?: string | null;
  referralCode: string | null;
  assignedTo: string | null;
  assignedOfficerName?: string | null;
  status: LeadStatus;
  priority: LeadPriority;
  notes: string | null;
  consentToContact: boolean;
  consentRecordedAt: string | null;
  convertedApplicationId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface RecruitmentInteractionRecord {
  id: string;
  leadId: string;
  interactionType: InteractionType;
  direction: InteractionDirection;
  subject: string | null;
  description: string | null;
  outcome: string | null;
  performedBy: string;
  performedByName?: string | null;
  interactionAt: string;
  createdAt: string;
}

export interface RecruitmentFollowUpRecord {
  id: string;
  leadId: string;
  leadNumber?: string | null;
  leadName?: string | null;
  leadPhone?: string | null;
  assignedTo: string;
  assignedOfficerName?: string | null;
  dueAt: string;
  title: string;
  description: string | null;
  status: FollowUpStatus;
  completedAt: string | null;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface RecruitmentAuditLogRecord {
  id: string;
  actorId: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export interface LeadListFilters {
  search?: string;
  status?: LeadStatus;
  source?: LeadSource;
  assignedTo?: string;
  campaignId?: string;
  page?: number;
  limit?: number;
}

export interface RecruitmentStaffOption {
  id: string;
  fullName: string;
  role: string;
}

export interface RecruitmentDashboardStats {
  totalLeads: number;
  newThisMonth: number;
  unassigned: number;
  overdueFollowUps: number;
  pendingFollowUps: number;
  appliedCount: number;
  admittedCount: number;
  enrolledCount: number;
  conversionRates: {
    enquiryToApplicationPct: number;
    enquiryToAdmissionPct: number;
    enquiryToEnrolmentPct: number;
  };
  byStatus: Array<{ status: LeadStatus; count: number }>;
  bySource: Array<{ source: LeadSource; count: number }>;
  officers: RecruitmentStaffOption[];
}
