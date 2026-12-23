-- Refer & Grow — Student Ambassador Programme (Idempotent Migration)
-- Run as the Cloud SQL schema owner (e.g. ai_studio_admin).
-- Safe to run multiple times.

ALTER TABLE admissions_applications
  ADD COLUMN IF NOT EXISTS referral_code text;

CREATE INDEX IF NOT EXISTS admissions_app_referral_code_idx
  ON admissions_applications (referral_code);

CREATE TABLE IF NOT EXISTS student_referral_codes (
  id text PRIMARY KEY,
  code text NOT NULL,
  referrer_uid text NOT NULL,
  registration_number text NOT NULL,
  referrer_name text NOT NULL,
  role text NOT NULL DEFAULT 'STUDENT',
  active boolean NOT NULL DEFAULT true,
  created_at timestamp NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS student_referral_code_unique_idx
  ON student_referral_codes (code);

CREATE UNIQUE INDEX IF NOT EXISTS student_referral_referrer_uid_idx
  ON student_referral_codes (referrer_uid);

CREATE INDEX IF NOT EXISTS student_referral_code_active_idx
  ON student_referral_codes (code, active);

CREATE TABLE IF NOT EXISTS student_referral_visits (
  id text PRIMARY KEY,
  referral_code text NOT NULL REFERENCES student_referral_codes(code) ON DELETE CASCADE,
  visitor_hash text NOT NULL,
  landing_path text NOT NULL DEFAULT '/refer',
  created_at timestamp NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS student_referral_visit_unique_idx
  ON student_referral_visits (referral_code, visitor_hash);

CREATE INDEX IF NOT EXISTS student_referral_visit_created_idx
  ON student_referral_visits (created_at);
