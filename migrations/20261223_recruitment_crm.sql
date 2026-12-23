-- Recruitment CRM — Prospective Students, Campaigns, Interactions, Follow-ups & Audit Logs
-- Run as the Cloud SQL schema owner (e.g. ai_studio_admin).
-- Safe to run multiple times.

CREATE TABLE IF NOT EXISTS recruitment_campaigns (
  id text PRIMARY KEY,
  name text NOT NULL,
  campaign_code text NOT NULL UNIQUE,
  description text,
  source text NOT NULL DEFAULT 'OTHER',
  medium text,
  start_date text,
  end_date text,
  status text NOT NULL DEFAULT 'DRAFT',
  created_by text,
  created_at timestamp NOT NULL DEFAULT now(),
  updated_at timestamp NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS recruitment_campaign_source_idx
  ON recruitment_campaigns (source);

CREATE TABLE IF NOT EXISTS recruitment_leads (
  id text PRIMARY KEY,
  lead_number text NOT NULL UNIQUE,
  first_name text NOT NULL,
  middle_name text,
  last_name text NOT NULL,
  email text,
  phone text NOT NULL,
  alternative_phone text,
  county text,
  town text,
  preferred_course text,
  preferred_intake text,
  education_level text,
  source text NOT NULL DEFAULT 'OTHER',
  campaign_id text REFERENCES recruitment_campaigns(id) ON DELETE SET NULL,
  referral_code text,
  assigned_to text,
  status text NOT NULL DEFAULT 'NEW',
  priority text NOT NULL DEFAULT 'NORMAL',
  notes text,
  consent_to_contact boolean NOT NULL DEFAULT false,
  consent_recorded_at timestamp,
  converted_application_id text,
  created_at timestamp NOT NULL DEFAULT now(),
  updated_at timestamp NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS recruitment_leads_status_idx
  ON recruitment_leads (status);

CREATE INDEX IF NOT EXISTS recruitment_leads_assigned_idx
  ON recruitment_leads (assigned_to);

CREATE INDEX IF NOT EXISTS recruitment_leads_phone_idx
  ON recruitment_leads (phone);

CREATE INDEX IF NOT EXISTS recruitment_leads_created_idx
  ON recruitment_leads (created_at);

CREATE TABLE IF NOT EXISTS recruitment_interactions (
  id text PRIMARY KEY,
  lead_id text NOT NULL REFERENCES recruitment_leads(id) ON DELETE CASCADE,
  interaction_type text NOT NULL,
  direction text NOT NULL DEFAULT 'OUTBOUND',
  subject text,
  description text,
  outcome text,
  performed_by text NOT NULL,
  interaction_at timestamp NOT NULL DEFAULT now(),
  created_at timestamp NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS recruitment_interactions_lead_idx
  ON recruitment_interactions (lead_id, interaction_at);

CREATE TABLE IF NOT EXISTS recruitment_followups (
  id text PRIMARY KEY,
  lead_id text NOT NULL REFERENCES recruitment_leads(id) ON DELETE CASCADE,
  assigned_to text NOT NULL,
  due_at timestamp NOT NULL,
  title text NOT NULL,
  description text,
  status text NOT NULL DEFAULT 'PENDING',
  completed_at timestamp,
  created_by text NOT NULL,
  created_at timestamp NOT NULL DEFAULT now(),
  updated_at timestamp NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS recruitment_followups_due_idx
  ON recruitment_followups (due_at, status);

CREATE TABLE IF NOT EXISTS recruitment_audit_logs (
  id text PRIMARY KEY,
  actor_id text,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text,
  metadata jsonb,
  created_at timestamp NOT NULL DEFAULT now()
);
