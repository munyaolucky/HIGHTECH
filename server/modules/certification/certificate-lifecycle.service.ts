export interface CertificateRepository { findById(id: string): Promise<{ id: string; status: string; applicationId: string; certificateNumber: string; } | null>; approve(input: { certificateId: string; approvedBy: string; approvedAt: Date; }): Promise<void>; issue(input: { certificateId: string; issuedBy: string; issuedAt: Date; certificateNumber: string; }): Promise<void>; revoke(input: { certificateId: string; revokedBy: string; revokedAt: Date; reason: string; }): Promise<void>; writeAudit(input: { certificateId: string; actorId: string; action: string; reason?: string; occurredAt: Date; }): Promise<void>; }

export class CertificateLifecycleService {
  constructor(private readonly repository: CertificateRepository) {}
  async approve(certificateId: string, actorId: string): Promise<void> {
    const certificate = await this.repository.findById(certificateId);
    if (!certificate) throw new Error("CERTIFICATE_NOT_FOUND");
    if (certificate.status !== "PENDING_APPROVAL") throw new Error("INVALID_CERTIFICATE_APPROVAL_STATE");
    const now = new Date();
    await this.repository.approve({ certificateId, approvedBy: actorId, approvedAt: now });
    await this.repository.writeAudit({ certificateId, actorId, action: "CERTIFICATE_APPROVED", occurredAt: now });
  }
  async issue(certificateId: string, actorId: string): Promise<void> {
    const certificate = await this.repository.findById(certificateId);
    if (!certificate) throw new Error("CERTIFICATE_NOT_FOUND");
    if (certificate.status !== "APPROVED") throw new Error("CERTIFICATE_NOT_APPROVED");
    const now = new Date();
    await this.repository.issue({ certificateId, issuedBy: actorId, issuedAt: now, certificateNumber: certificate.certificateNumber });
    await this.repository.writeAudit({ certificateId, actorId, action: "CERTIFICATE_ISSUED", occurredAt: now });
  }
  async revoke(certificateId: string, actorId: string, reason: string): Promise<void> {
    if (!reason.trim()) throw new Error("REVOCATION_REASON_REQUIRED");
    const certificate = await this.repository.findById(certificateId);
    if (!certificate) throw new Error("CERTIFICATE_NOT_FOUND");
    if (certificate.status !== "ISSUED" && certificate.status !== "REISSUED") throw new Error("CERTIFICATE_NOT_REVOCABLE");
    const now = new Date();
    await this.repository.revoke({ certificateId, revokedBy: actorId, revokedAt: now, reason: reason.trim() });
    await this.repository.writeAudit({ certificateId, actorId, action: "CERTIFICATE_REVOKED", reason: reason.trim(), occurredAt: now });
  }
}
