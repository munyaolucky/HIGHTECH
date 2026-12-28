-- HIGHTECH INTERNATIONAL COLLEGE
-- Additive migration proposal for hashed, expiring student portal activation invitations.
-- Safe to run repeatedly (IF NOT EXISTS). Raw invitation tokens are never stored in the database.

BEGIN;

CREATE TABLE IF NOT EXISTS student_portal_invitations (
    id VARCHAR(100) PRIMARY KEY,
    registration_id VARCHAR(100) NOT NULL,
    student_user_id VARCHAR(100) NOT NULL,
    student_email VARCHAR(255) NOT NULL,
    token_hash CHAR(64) NOT NULL UNIQUE,
    status VARCHAR(32) NOT NULL DEFAULT 'PENDING',
    expires_at TIMESTAMPTZ NOT NULL,
    used_at TIMESTAMPTZ,
    revoked_at TIMESTAMPTZ,
    invited_by VARCHAR(100) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT student_portal_invitations_status_check
      CHECK (status IN ('PENDING', 'USED', 'REVOKED', 'EXPIRED'))
);

CREATE INDEX IF NOT EXISTS idx_student_portal_invitations_reg_status
  ON student_portal_invitations (registration_id, status);

CREATE INDEX IF NOT EXISTS idx_student_portal_invitations_expires
  ON student_portal_invitations (expires_at)
  WHERE status = 'PENDING';

CREATE TABLE IF NOT EXISTS student_portal_activation_audit (
    id BIGSERIAL PRIMARY KEY,
    invitation_id VARCHAR(100),
    registration_id VARCHAR(100) NOT NULL,
    event_type VARCHAR(64) NOT NULL,
    actor_type VARCHAR(32) NOT NULL,
    actor_id VARCHAR(100),
    ip_address VARCHAR(64),
    user_agent TEXT,
    detail TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_student_portal_activation_audit_reg
  ON student_portal_activation_audit (registration_id, created_at DESC);

COMMIT;
