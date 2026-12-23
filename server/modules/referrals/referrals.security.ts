import {
  createHash,
  randomBytes,
} from "node:crypto";

import type {
  Request,
  Response,
  NextFunction,
} from "express";

const CODE_PATTERN = /^[A-Z0-9]{6,24}$/;

export function normalizeCode(
  value: unknown,
): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const normalized = value.trim().toUpperCase();

  return CODE_PATTERN.test(normalized)
    ? normalized
    : null;
}

export function safeText(
  value: unknown,
  maximumLength: number,
): string {
  if (typeof value !== "string") {
    return "";
  }

  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .trim()
    .slice(0, maximumLength);
}

export function hashValue(
  value: string,
  secret: string,
): string {
  return createHash("sha256")
    .update(secret)
    .update(":")
    .update(value)
    .digest("hex");
}

export function createRequestFingerprint(
  request: Request,
  secret: string,
): string {
  /*
   * This is a short-term deduplication fingerprint, not a
   * permanent visitor identity. Avoid storing raw IP addresses
   * or user-agent strings in referral analytics.
   */
  const ip = request.ip || "unknown";
  const agent = request.get("user-agent") || "unknown";

  const dailyBucket = new Date()
    .toISOString()
    .slice(0, 10);

  return hashValue(
    `${ip}:${agent}:${dailyBucket}`,
    secret,
  );
}

export function requireValidReferralCode(
  request: Request,
  response: Response,
  next: NextFunction,
): void {
  const code = normalizeCode(request.params.code);

  if (!code) {
    response.status(400).json({
      success: false,
      code: "INVALID_REFERRAL_CODE",
      message: "The referral code is invalid.",
    });
    return;
  }

  request.params.code = code;
  next();
}

export function createCsrfToken(): string {
  return randomBytes(32).toString("hex");
}

export function safeCampaignValue(
  value: unknown,
): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }

  const cleaned = value.trim().slice(0, 120);

  return cleaned || undefined;
}

export function referralErrorResponse(
  error: unknown,
  response: Response,
): void {
  const candidate = error as {
    statusCode?: number;
    code?: string;
    message?: string;
  };

  const statusCode =
    typeof candidate?.statusCode === "number"
      ? candidate.statusCode
      : 500;

  const safeStatus = [400, 401, 403, 404, 409, 429, 503]
    .includes(statusCode)
      ? statusCode
      : 500;

  response.status(safeStatus).json({
    success: false,
    code: candidate?.code ?? "REFERRAL_OPERATION_FAILED",
    message:
      safeStatus === 500
        ? "The referral request could not be completed."
        : candidate?.message ?? "The request could not be completed.",
  });
}