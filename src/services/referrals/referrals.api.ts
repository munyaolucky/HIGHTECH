import { parseJsonSafely } from '../../lib/safeJson';

export interface ReferralStatistics {
  visits: number;
  leads: number;
  applications: number;
  admitted: number;
  enrolled: number;
  conversionRate: number;
}

export interface ReferralActivity {
  id: string;
  type: string;
  description: string;
  createdAt: string;
}

export interface ReferralTierInfo {
  code: 'STARTER' | 'BRONZE' | 'SILVER' | 'GOLD' | 'PLATINUM';
  label: string;
  minEnrolments: number;
  nextTierLabel: string | null;
  nextTierMin: number | null;
  remainingForNext: number;
  progressPercent: number;
  recognitionNote: string;
}

export interface ReferralDashboard {
  referralCode: string;
  referralUrl: string;
  isActive: boolean;
  tier?: ReferralTierInfo;
  statistics: ReferralStatistics;
  recentActivity: ReferralActivity[];
}

export interface ReferralLead {
  id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  county: string | null;
  preferredCourse?: string | null;
  leadStatus: string;
  createdAt: string;
}

export interface ReferralAchievementBadge {
  id: string;
  label: string;
  description: string;
  unlocked: boolean;
}

export interface ReferralAchievementsData {
  code: string;
  referrerName: string;
  enrolled: number;
  tier: ReferralTierInfo;
  badges: ReferralAchievementBadge[];
  certificateAvailable: boolean;
  certificateUrl: string;
}

export interface ReferralLeaderboardEntry {
  rank: number;
  code: string;
  referrerName: string;
  registrationNumber: string;
  role: string;
  active: boolean;
  visits: number;
  applications: number;
  admitted: number;
  enrolled: number;
  tier: ReferralTierInfo;
}

export interface ReferralLeaderboardData {
  scope: 'weekly' | 'monthly' | 'all';
  policyNote: string;
  leaderboard: ReferralLeaderboardEntry[];
  me: ReferralLeaderboardEntry | null;
  totalAmbassadors: number;
}

export interface ReferralCampaignTemplate {
  id: string;
  label: string;
  intake: string;
  kind: string;
  startsAt: string;
  endsAt: string;
}

export interface ReferralCampaignsData {
  active: {
    title: string;
    campusLabel: string;
    enabled: boolean;
    analyticsEnabled: boolean;
  };
  templates: ReferralCampaignTemplate[];
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
  code?: string;
  errors?: Record<string, string>;
}

const API_BASE =
  (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL) || '';

async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    credentials: 'include',
    headers: {
      Accept: 'application/json',
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  });

  const result = await parseJsonSafely<ApiResponse<unknown>>(response);

  if (!response.ok || !result) {
    throw new Error(
      result?.message ||
        result?.error ||
        `Request failed (${response.status}). Please try again.`
    );
  }

  return result as T;
}

export const referralsApi = {
  getDashboard() {
    return request<ApiResponse<ReferralDashboard>>(
      '/api/student/referrals/dashboard'
    );
  },

  getLeads(page = 1, pageSize = 20) {
    const query = new URLSearchParams({
      page: String(page),
      pageSize: String(pageSize),
    });

    return request<
      ApiResponse<{
        rows: ReferralLead[];
        pagination: {
          page: number;
          pageSize: number;
          total: number;
          totalPages: number;
        };
      }>
    >(`/api/student/referrals/leads?${query}`);
  },

  getAchievements() {
    return request<ApiResponse<ReferralAchievementsData>>(
      '/api/referrals/achievements'
    );
  },

  getLeaderboard(scope: 'weekly' | 'monthly' | 'all' = 'all') {
    const query = new URLSearchParams({ scope });
    return request<ApiResponse<ReferralLeaderboardData>>(
      `/api/referrals/leaderboard?${query}`
    );
  },

  getCampaigns() {
    return request<ApiResponse<ReferralCampaignsData>>(
      '/api/referrals/campaigns'
    );
  },

  recordPublicVisit(code: string, landingPath: string) {
    return request<ApiResponse<null>>(
      `/api/public/referrals/${encodeURIComponent(code)}/visit`,
      {
        method: 'POST',
        body: JSON.stringify({ landingPath }),
      }
    );
  },

  submitEnquiry(
    code: string,
    data: {
      fullName: string;
      email?: string;
      phone?: string;
      interestedCourseId?: string;
      county?: string;
      consentToContact: boolean;
    }
  ) {
    return request<
      ApiResponse<{
        id: string;
        status: string;
        message: string;
      }>
    >(`/api/public/referrals/${encodeURIComponent(code)}/enquiries`, {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },
};