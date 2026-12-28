-- HIGHTECH INTERNATIONAL COLLEGE
-- Additive migration proposal for dedicated Admissions Registration Lifecycle tracking.
-- Safe to run repeatedly (IF NOT EXISTS). Review against existing tables before applying.
-- Note: Existing `registration_number_sequences`, `admissions_applications`, and `student_profiles`
-- remain intact; runtime code uses those tables and/or safe fallback when these tables are pending.

BEGIN;

CREATE TABLE IF NOT EXISTS admission_registration_sequences (
    id BIGSERIAL PRIMARY KEY,
    campus_id VARCHAR(100) NOT NULL,
    registration_year INTEGER NOT NULL,
    last_sequence BIGINT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT admission_registration_sequences_year_check
      CHECK (registration_year BETWEEN 2000 AND 2200),
    CONSTRAINT admission_registration_sequences_sequence_check
      CHECK (last_sequence >= 0),
    CONSTRAINT admission_registration_sequences_unique_campus_year
      UNIQUE (campus_id, registration_year)
);

CREATE TABLE IF NOT EXISTS admission_registration_records (
    id VARCHAR(100) PRIMARY KEY,
    application_id VARCHAR(100) NOT NULL UNIQUE,
    student_user_id VARCHAR(100),
    campus_id VARCHAR(100) NOT NULL,
    campus_code VARCHAR(16) NOT NULL,
    programme_id VARCHAR(100) NOT NULL,
    intake_id VARCHAR(100) NOT NULL,
    registration_year INTEGER NOT NULL,
    sequence_number BIGINT NOT NULL,
    registration_number VARCHAR(64) NOT NULL UNIQUE,
    status VARCHAR(32) NOT NULL DEFAULT 'ALLOCATED',
    allocated_by VARCHAR(100) NOT NULL,
    allocated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    portal_invited_at TIMESTAMPTZ,
    portal_activated_at TIMESTAMPTZ,
    profile_submitted_at TIMESTAMPTZ,
    admissions_verified_at TIMESTAMPTZ,
    admissions_verified_by VARCHAR(100),
    enrolled_at TIMESTAMPTZ,
    enrolled_by VARCHAR(100),
    return_reason TEXT,
    cancellation_reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

    CONSTRAINT admission_registration_records_status_check
      CHECK (status IN ('ALLOCATED', 'PORTAL_PENDING', 'PORTAL_ACTIVE', 'ENROLLED', 'CANCELLED'))
);

CREATE INDEX IF NOT EXISTS idx_admission_reg_records_status
  ON admission_registration_records (status, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_admission_reg_records_campus_year
  ON admission_registration_records (campus_id, registration_year);

CREATE TABLE IF NOT EXISTS admission_registration_audit (
    id BIGSERIAL PRIMARY KEY,
    registration_id VARCHAR(100) NOT NULL REFERENCES admission_registration_records(id) ON DELETE CASCADE,
    action VARCHAR(64) NOT NULL,
    from_status VARCHAR(32),
    to_status VARCHAR(32),
    actor_user_id VARCHAR(100) NOT NULL,
    actor_role VARCHAR(64) NOT NULL,
    reason TEXT,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admission_reg_audit_reg_id
  ON admission_registration_audit (registration_id, created_at DESC);

COMMIT;
