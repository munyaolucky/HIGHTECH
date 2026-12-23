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

export interface ReferralDashboard {
  referralCode: string;
  referralUrl: string;
  isActive: boolean;
  statistics: ReferralStatistics;
  recentActivity: ReferralActivity[];
}

export interface ReferralLead {
  id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  county: string | null;
  leadStatus: string;
  createdAt: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
  code?: string;
  errors?: Record<string, string>;
}

const API_BASE =
  import.meta.env.VITE_API_BASE_URL ?? "";

async function request<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    credentials: "include",
    headers: {
      Accept: "application/json",
      ...(options.body
        ? { "Content-Type": "application/json" }
        : {}),
      ...options.headers,
    },
  });

  const result = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      result?.message ??
      `Request failed (${response.status})`,
    );
  }

  return result as T;
}

export const referralsApi = {
  getDashboard() {
    return request<ApiResponse<ReferralDashboard>>(
      "/api/student/referrals/dashboard",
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

  recordPublicVisit(
    code: string,
    landingPath: string,
  ) {
    return request<ApiResponse<null>>(
      `/api/public/referrals/${encodeURIComponent(code)}/visit`,
      {
        method: "POST",
        body: JSON.stringify({ landingPath }),
      },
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
    },
  ) {
    return request<
      ApiResponse<{
        id: string;
        status: string;
        message: string;
      }>
    >(
      `/api/public/referrals/${encodeURIComponent(code)}/enquiries`,
      {
        method: "POST",
        body: JSON.stringify(data),
      },
    );
  },
};