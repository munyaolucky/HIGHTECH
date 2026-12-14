import { createHash, randomBytes } from "node:crypto";

export function generateVerificationToken(): string { return randomBytes(32).toString("base64url"); }
export function hashVerificationToken(token: string): string { return createHash("sha256").update(token).digest("hex"); }
export function calculateDocumentHash(document: Buffer): string { return createHash("sha256").update(document).digest("hex"); }
export function buildVerificationUrl(publicBaseUrl: string, token: string): string { const base = publicBaseUrl.replace(/\/+$/, ""); return `${base}/verify-certificate/${encodeURIComponent(token)}`; }
