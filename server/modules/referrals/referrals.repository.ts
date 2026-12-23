import {
  randomUUID,
} from "node:crypto";

import type {
  ReferralCode,
  ReferralLead,
  ReferralLeadInput,
  ReferralVisit,
} from "./referrals.types";

export interface ReferralRepository {
  listStudentLeads(
    referralCode: string,
    page: number,
    pageSize: number,
  ): Promise<{
    rows: ReferralLead[];
    pagination: {
      page: number;
      pageSize: number;
      total: number;
      totalPages: number;
    };
  }>;
  getOrCreateCode(
    studentId: string,
  ): Promise<ReferralCode>;
  recordVisit(
    input: {
      referralCode: string;
      visitorFingerprint: string;
      landingPath?: string;
      campaignSource?: string;
      campaignMedium?: string;
      campaignName?: string;
    },
  ): Promise<ReferralVisit>;
  createLead(
    input: ReferralLeadInput,
  ): Promise<ReferralLead>;
  suspendCode(
    code: string,
    reason: string,
    adminUserId: string,
  ): Promise<void>;
  getCountsForCode(
    code: string,
  ): Promise<{
    visits: number;
    leads: number;
    admitted: number;
    enrolled: number;
    recentActivity: Array<{
      id: string;
      type: string;
      description: string;
      createdAt: string;
    }>;
  }>;
}

interface StoredLead extends ReferralLead {
  consentToContact: boolean;
}

interface StoredCode extends ReferralCode {
  suspendedReason?: string;
  suspendedBy?: string;
}

interface StoredVisit extends ReferralVisit {
  campaign: {
    source: string | null;
    medium: string | null;
    name: string | null;
  };
}

export class InMemoryReferralRepository
  implements ReferralRepository {
  private leads: StoredLead[] = [];
  private codes: StoredCode[] = [];
  private visits: StoredVisit[] = [];

  async listStudentLeads(
    referralCode: string,
    page: number,
    pageSize: number,
  ) {
    const all = this.leads
      .filter((lead) => lead.referralCode === referralCode)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const total = all.length;
    const start = (page - 1) * pageSize;

    return {
      rows: all.slice(start, start + pageSize),
      pagination: {
        page,
        pageSize,
        total,
        totalPages: Math.ceil(total / pageSize),
      },
    };
  }

  async getOrCreateCode(
    studentId: string,
  ): Promise<ReferralCode> {
    const existing = this.codes.find(
      (code) =>
        code.studentId === studentId && code.isActive,
    );

    if (existing) {
      return existing;
    }

    const code = `REF${randomUUID()
      .replace(/-/g, "")
      .slice(0, 8)
      .toUpperCase()}`;

    const created: StoredCode = {
      code,
      studentId,
      isActive: true,
      createdAt: new Date().toISOString(),
    };

    this.codes.push(created);

    return created;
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
    const visit: StoredVisit = {
      id: randomUUID(),
      referralCode: input.referralCode,
      visitorFingerprint: input.visitorFingerprint,
      landingPath: input.landingPath ?? null,
      campaign: {
        source: input.campaignSource ?? null,
        medium: input.campaignMedium ?? null,
        name: input.campaignName ?? null,
      },
      createdAt: new Date().toISOString(),
    };

    this.visits.push(visit);

    return visit;
  }

  async createLead(
    input: ReferralLeadInput,
  ): Promise<ReferralLead> {
    const lead: StoredLead = {
      id: randomUUID(),
      referralCode: input.referralCode,
      fullName: input.fullName,
      email: input.email ?? null,
      phone: input.phone ?? null,
      county: input.county ?? null,
      interestedCourseId: input.interestedCourseId ?? null,
      leadStatus: "NEW",
      createdAt: new Date().toISOString(),
      consentToContact: input.consentToContact,
    };

    this.leads.push(lead);

    return lead;
  }

  async suspendCode(
    code: string,
    reason: string,
    adminUserId: string,
  ): Promise<void> {
    const entry = this.codes.find(
      (candidate) => candidate.code === code,
    );

    if (!entry) {
      return;
    }

    entry.isActive = false;
    entry.suspendedReason = reason;
    entry.suspendedBy = adminUserId;
  }

  async getCountsForCode(code: string) {
    const codeVisits = this.visits.filter(
      (visit) => visit.referralCode === code,
    );
    const codeLeads = this.leads.filter(
      (lead) => lead.referralCode === code,
    );

    const recent = [
      ...codeVisits.map((visit) => ({
        id: visit.id,
        type: "VISIT",
        description: "Referral link visited.",
        createdAt: visit.createdAt,
      })),
      ...codeLeads.map((lead) => ({
        id: lead.id,
        type: "LEAD",
        description: `${lead.fullName} submitted an enquiry.`,
        createdAt: lead.createdAt,
      })),
    ].sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 10);

    return {
      visits: codeVisits.length,
      leads: codeLeads.length,
      admitted: 0,
      enrolled: 0,
      recentActivity: recent,
    };
  }
}