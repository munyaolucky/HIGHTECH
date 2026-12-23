export interface ReferralPrincipal {
  userId: string;
  studentId?: string;
  role: string;
  permissions: string[];
}

export interface ReferralLeadInput {
  referralCode: string;
  fullName: string;
  email?: string;
  phone?: string;
  interestedCourseId?: string;
  county?: string;
  consentToContact: boolean;
}

export interface ReferralLead {
  id: string;
  referralCode: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  county: string | null;
  interestedCourseId: string | null;
  leadStatus: string;
  createdAt: string;
}

export interface ReferralVisit {
  id: string;
  referralCode: string;
  visitorFingerprint: string;
  landingPath: string | null;
  campaign: {
    source: string | null;
    medium: string | null;
    name: string | null;
  };
  createdAt: string;
}

export interface ReferralCode {
  code: string;
  studentId: string;
  isActive: boolean;
  createdAt: string;
}

export interface ReferralDashboard {
  referralCode: string;
  referralUrl: string;
  isActive: boolean;
  statistics: {
    visits: number;
    leads: number;
    applications: number;
    admitted: number;
    enrolled: number;
    conversionRate: number;
  };
  recentActivity: Array<{
    id: string;
    type: string;
    description: string;
    createdAt: string;
  }>;
}