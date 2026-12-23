import type {
  ReferralLeadInput,
} from "./referrals.types";

export interface ValidationResult<T> {
  valid: boolean;
  data?: T;
  errors: Record<string, string>;
}

export function validatePagination(
  page: unknown,
  pageSize: unknown,
): { page: number; pageSize: number } {
  const parsedPage =
    typeof page === "string" && page.trim() !== ""
      ? Number.parseInt(page, 10)
      : 1;
  const parsedPageSize =
    typeof pageSize === "string" && pageSize.trim() !== ""
      ? Number.parseInt(pageSize, 10)
      : 20;

  const safePage =
    Number.isFinite(parsedPage) && parsedPage > 0
      ? parsedPage
      : 1;
  const safePageSize =
    Number.isFinite(parsedPageSize) && parsedPageSize > 0
      ? Math.min(parsedPageSize, 100)
      : 20;

  return {
    page: safePage,
    pageSize: safePageSize,
  };
}

const EMAIL_PATTERN =
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_PATTERN = /^\+?[0-9][0-9\- ]{6,19}$/;

export function validateCreateReferralLead(
  input: Record<string, unknown>,
): ValidationResult<ReferralLeadInput> {
  const errors: Record<string, string> = {};

  const fullName =
    typeof input.fullName === "string"
      ? input.fullName.trim().slice(0, 120)
      : "";

  const email =
    typeof input.email === "string"
      ? input.email.trim().slice(0, 200)
      : "";
  const phone =
    typeof input.phone === "string"
      ? input.phone.trim().slice(0, 40)
      : "";

  const referralCode =
    typeof input.referralCode === "string"
      ? input.referralCode.trim().toUpperCase()
      : "";

  const consentToContact =
    input.consentToContact === true ||
    input.consentToContact === "true";

  if (!fullName) {
    errors.fullName =
      "Full name is required.";
  }

  if (email && !EMAIL_PATTERN.test(email)) {
    errors.email = "Enter a valid email address.";
  }

  if (!email && !phone) {
    errors.contact =
      "Provide an email address or phone number.";
  }

  if (phone && !PHONE_PATTERN.test(phone)) {
    errors.phone = "Enter a valid phone number.";
  }

  if (referralCode.length < 6 || referralCode.length > 24) {
    errors.referralCode =
      "Enter a valid referral code.";
  }

  if (!consentToContact) {
    errors.consentToContact =
      "Consent to contact is required.";
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  const data: ReferralLeadInput = {
    referralCode,
    fullName,
    email: email || undefined,
    phone: phone || undefined,
    interestedCourseId:
      typeof input.interestedCourseId === "string"
        ? input.interestedCourseId.slice(0, 100)
        : undefined,
    county:
      typeof input.county === "string"
        ? input.county.trim().slice(0, 80)
        : undefined,
    consentToContact,
  };

  return { valid: true, data, errors };
}