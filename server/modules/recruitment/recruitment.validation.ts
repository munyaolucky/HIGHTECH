import {
  CAMPAIGN_STATUSES,
  INTERACTION_DIRECTIONS,
  INTERACTION_TYPES,
  LEAD_PRIORITIES,
  LEAD_SOURCES,
  LEAD_STATUSES,
  type CampaignStatus,
  type InteractionDirection,
  type InteractionType,
  type LeadPriority,
  type LeadSource,
  type LeadStatus,
} from './recruitment.types.ts';
import {
  isStudentReferralCodeFormatValid,
  normalizeStudentReferralCode,
} from '../referrals/student-referrals.policy.ts';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_PATTERN = /^[+\d][\d\s\-()]{6,22}$/;
const CAMPAIGN_CODE_PATTERN = /^[A-Z0-9_-]{3,40}$/;

function cleanText(value: unknown, maxLen: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.replace(/\s+/g, ' ').trim();
  return trimmed ? trimmed.slice(0, maxLen) : null;
}

function cleanMultiline(value: unknown, maxLen: number): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, maxLen) : null;
}

export interface ValidationError {
  statusCode: number;
  message: string;
}

export const isValidLeadStatus = (v: unknown): v is LeadStatus =>
  typeof v === 'string' && (LEAD_STATUSES as readonly string[]).includes(v);
export const isValidLeadSource = (v: unknown): v is LeadSource =>
  typeof v === 'string' && (LEAD_SOURCES as readonly string[]).includes(v);
export const isValidLeadPriority = (v: unknown): v is LeadPriority =>
  typeof v === 'string' && (LEAD_PRIORITIES as readonly string[]).includes(v);
export const isValidInteractionType = (v: unknown): v is InteractionType =>
  typeof v === 'string' && (INTERACTION_TYPES as readonly string[]).includes(v);
export const isValidInteractionDirection = (v: unknown): v is InteractionDirection =>
  typeof v === 'string' && (INTERACTION_DIRECTIONS as readonly string[]).includes(v);
export const isValidCampaignStatus = (v: unknown): v is CampaignStatus =>
  typeof v === 'string' && (CAMPAIGN_STATUSES as readonly string[]).includes(v);

export interface ValidatedPublicLeadInput {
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
  campaignCode: string | null;
  referralCode: string | null;
  notes: string | null;
  consentToContact: true;
}

export function validatePublicLeadInput(
  raw: unknown
): { ok: true; data: ValidatedPublicLeadInput } | { ok: false; error: ValidationError } {
  const body = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  if (body.consentToContact !== true) {
    return {
      ok: false,
      error: {
        statusCode: 400,
        message: 'Please confirm your consent for HIGHTECH INTERNATIONAL COLLEGE Admissions to contact you regarding your enquiry.',
      },
    };
  }

  const firstName = cleanText(body.firstName, 80);
  const lastName = cleanText(body.lastName, 80);
  if (!firstName || !lastName) {
    return { ok: false, error: { statusCode: 400, message: 'First name and last name are required.' } };
  }

  const phone = cleanText(body.phone, 24);
  if (!phone || !PHONE_PATTERN.test(phone)) {
    return { ok: false, error: { statusCode: 400, message: 'Please provide a valid phone number.' } };
  }

  const email = cleanText(body.email, 160)?.toLowerCase() ?? null;
  if (email && !EMAIL_PATTERN.test(email)) {
    return { ok: false, error: { statusCode: 400, message: 'Please provide a valid email address.' } };
  }

  const referralCodeRaw = normalizeStudentReferralCode(body.referralCode);
  if (referralCodeRaw && !isStudentReferralCodeFormatValid(referralCodeRaw)) {
    return { ok: false, error: { statusCode: 400, message: 'The referral code format is invalid.' } };
  }

  const rawCampaignCode = cleanText(body.campaignCode, 40)?.toUpperCase() ?? null;
  const campaignCode = rawCampaignCode && CAMPAIGN_CODE_PATTERN.test(rawCampaignCode) ? rawCampaignCode : null;

  const rawSource = typeof body.source === 'string' ? body.source.trim().toUpperCase() : '';
  const source: LeadSource = isValidLeadSource(rawSource)
    ? rawSource
    : referralCodeRaw
      ? 'REFERRAL'
      : 'WEBSITE';

  return {
    ok: true,
    data: {
      firstName,
      middleName: cleanText(body.middleName, 80),
      lastName,
      email,
      phone,
      alternativePhone: cleanText(body.alternativePhone, 24),
      county: cleanText(body.county, 80),
      town: cleanText(body.town, 80),
      preferredCourse: cleanText(body.preferredCourse, 180),
      preferredIntake: cleanText(body.preferredIntake, 80),
      educationLevel: cleanText(body.educationLevel, 80),
      source,
      campaignCode,
      referralCode: referralCodeRaw || null,
      notes: cleanMultiline(body.notes, 1000),
      consentToContact: true,
    },
  };
}

export function validateInteractionInput(raw: unknown) {
  const body = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const rawType = typeof body.interactionType === 'string' ? body.interactionType.trim().toUpperCase() : 'NOTE';
  if (!isValidInteractionType(rawType)) {
    return { ok: false as const, error: { statusCode: 400, message: 'Invalid interaction type.' } };
  }
  const rawDir = typeof body.direction === 'string' ? body.direction.trim().toUpperCase() : 'OUTBOUND';
  if (!isValidInteractionDirection(rawDir)) {
    return { ok: false as const, error: { statusCode: 400, message: 'Invalid interaction direction.' } };
  }
  const subject = cleanText(body.subject, 160);
  const description = cleanMultiline(body.description, 2000);
  const outcome = cleanText(body.outcome, 160);
  if (!subject && !description) {
    return { ok: false as const, error: { statusCode: 400, message: 'Provide a subject or note description.' } };
  }
  return {
    ok: true as const,
    data: { interactionType: rawType, direction: rawDir, subject, description, outcome },
  };
}

export function validateFollowUpInput(raw: unknown) {
  const body = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const leadId = cleanText(body.leadId, 100);
  const title = cleanText(body.title, 160);
  const dueRaw = typeof body.dueAt === 'string' ? body.dueAt.trim() : '';
  const dueDate = new Date(dueRaw);
  if (!leadId || !title || !dueRaw || Number.isNaN(dueDate.getTime())) {
    return {
      ok: false as const,
      error: { statusCode: 400, message: 'leadId, title, and a valid dueAt date/time are required.' },
    };
  }
  return {
    ok: true as const,
    data: {
      leadId,
      assignedTo: cleanText(body.assignedTo, 120),
      dueAt: dueDate.toISOString(),
      title,
      description: cleanMultiline(body.description, 1000),
    },
  };
}

export function validateCampaignInput(raw: unknown) {
  const body = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const name = cleanText(body.name, 140);
  const campaignCode = cleanText(body.campaignCode, 40)?.toUpperCase().replace(/\s+/g, '-') ?? null;
  if (!name || !campaignCode || !CAMPAIGN_CODE_PATTERN.test(campaignCode)) {
    return {
      ok: false as const,
      error: { statusCode: 400, message: 'Campaign name and a code (3-40 letters, numbers, dashes or underscores) are required.' },
    };
  }
  const rawSource = typeof body.source === 'string' ? body.source.trim().toUpperCase() : 'OTHER';
  const rawStatus = typeof body.status === 'string' ? body.status.trim().toUpperCase() : 'DRAFT';
  return {
    ok: true as const,
    data: {
      name,
      campaignCode,
      description: cleanMultiline(body.description, 1000),
      source: isValidLeadSource(rawSource) ? rawSource : ('OTHER' as LeadSource),
      medium: cleanText(body.medium, 80),
      startDate: cleanText(body.startDate, 32),
      endDate: cleanText(body.endDate, 32),
      status: isValidCampaignStatus(rawStatus) ? rawStatus : ('DRAFT' as CampaignStatus),
    },
  };
}

export function csvSafeCell(value: unknown): string {
  const raw = String(value ?? '');
  const safe = (/^[=+@-]/.test(raw) ? `'${raw}` : raw).replace(/"/g, '""');
  return `"${safe}"`;
}
