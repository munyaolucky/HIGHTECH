import {
  InMemoryReferralRepository,
} from "./referrals.repository";

import type {
  ReferralDashboard,
  ReferralLeadInput,
  ReferralVisit,
} from "./referrals.types";

export class ReferralError extends Error {
  readonly statusCode: number;
  readonly code: string;

  constructor(
    message: string,
    statusCode: number,
    code: string,
  ) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

export interface ReferralServiceOptions {
  publicBaseUrl: string;
}

export class ReferralService {
  private readonly repository: InMemoryReferralRepository;
  private readonly publicBaseUrl: string;

  constructor(
    repository: InMemoryReferralRepository,
    options: ReferralServiceOptions,
  ) {
    this.repository = repository;
    this.publicBaseUrl = options.publicBaseUrl;
  }

  async getStudentDashboard(
    studentId: string,
  ): Promise<ReferralDashboard> {
    const referral = await this.repository.getOrCreateCode(
      studentId,
    );

    const counts = await this.repository.getCountsForCode(
      referral.code,
    );

    return {
      referralCode: referral.code,
      referralUrl: `${this.publicBaseUrl}/refer/${referral.code}`,
      isActive: referral.isActive,
      statistics: {
        visits: counts.visits,
        leads: counts.leads,
        applications: counts.leads,
        admitted: counts.admitted,
        enrolled: counts.enrolled,
        conversionRate:
          counts.leads > 0
            ? Math.round((counts.admitted / counts.leads) * 1000) / 10
            : 0,
      },
      recentActivity: counts.recentActivity,
    };
  }

  async getOrCreateStudentCode(
    studentId: string,
  ): Promise<{ referralCode: string; isActive: boolean }> {
    const referral = await this.repository.getOrCreateCode(
      studentId,
    );

    return {
      referralCode: referral.code,
      isActive: referral.isActive,
    };
  }

  async recordVisit(
    input: {
      referralCode: string;
      visitorFingerprint: string;
      landingPath?: string;
      campaignSource?: string;
      campaignMedium?: string;
      campaignName?: string;
    },
  ): Promise<ReferralVisit> {
    return this.repository.recordVisit(input);
  }

  async createLead(
    input: ReferralLeadInput,
  ): Promise<{ id: string; status: string; message: string }> {
    const lead = await this.repository.createLead(input);

    return {
      id: lead.id,
      status: lead.leadStatus,
      message:
        "Your enquiry has been received. Our admissions team will contact you shortly.",
    };
  }

  async suspendReferralCode(
    code: string,
    reason: string,
    adminUserId: string,
  ): Promise<void> {
    await this.repository.suspendCode(
      code,
      reason,
      adminUserId,
    );
  }
}

export function createReferralService(
  options: ReferralServiceOptions,
): ReferralService {
  return new ReferralService(
    new InMemoryReferralRepository(),
    options,
  );
}