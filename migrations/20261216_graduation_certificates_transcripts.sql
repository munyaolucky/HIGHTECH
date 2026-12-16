-- Parts 6-9: Live Countdowns, Graduation Management, Certificates & Academic Transcripts
-- Generated for HI-TECH College Portal (PostgreSQL)

CREATE TABLE IF NOT EXISTS college_countdowns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title VARCHAR(200) NOT NULL,
  description TEXT,
  category VARCHAR(40) NOT NULL DEFAULT 'CUSTOM',
  target_date TIMESTAMPTZ NOT NULL,
  end_date TIMESTAMPTZ,
  timezone VARCHAR(64) NOT NULL DEFAULT 'Africa/Nairobi',
  location VARCHAR(240),
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  show_on_website BOOLEAN NOT NULL DEFAULT TRUE,
  show_on_portal BOOLEAN NOT NULL DEFAULT TRUE,
  show_on_mobile BOOLEAN NOT NULL DEFAULT TRUE,
  show_on_dashboard BOOLEAN NOT NULL DEFAULT TRUE,
  priority INTEGER NOT NULL DEFAULT 50,
  image_url TEXT,
  registration_url TEXT,
  created_by VARCHAR(120),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS college_countdowns_published_idx ON college_countdowns(is_published);
CREATE INDEX IF NOT EXISTS college_countdowns_category_idx ON college_countdowns(category);
CREATE INDEX IF NOT EXISTS college_countdowns_target_idx ON college_countdowns(target_date);
CREATE INDEX IF NOT EXISTS college_countdowns_priority_idx ON college_countdowns(priority);

DO $$ BEGIN
  CREATE TYPE graduation_status AS ENUM (
    'DRAFT','PUBLISHED','REGISTRATION_OPEN','REGISTRATION_CLOSED','IN_PROGRESS','COMPLETED','CANCELLED'
  );
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE graduate_eligibility_status AS ENUM (
    'PENDING_REVIEW','ELIGIBLE','NOT_ELIGIBLE','CONDITIONALLY_ELIGIBLE','APPROVED'
  );
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE graduation_registration_status AS ENUM (
    'NOT_REGISTERED','SUBMITTED','UNDER_REVIEW','APPROVED','REJECTED','WITHDRAWN'
  );
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE graduation_clearance_status AS ENUM (
    'PENDING','CLEARED','NOT_CLEARED','WAIVED'
  );
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE graduation_clearance_department AS ENUM (
    'ACADEMIC','FINANCE','LIBRARY','ADMINISTRATION'
  );
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE certificate_status AS ENUM (
    'DRAFT','PENDING_APPROVAL','APPROVED','GENERATED','ISSUED','REVOKED','SUPERSEDED','REPLACED'
  );
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE certificate_type AS ENUM (
    'ACADEMIC_CERTIFICATE','DIPLOMA','HIGHER_DIPLOMA','PROFESSIONAL_CERTIFICATE',
    'TECHNICAL_CERTIFICATE','SHORT_COURSE_CERTIFICATE','ACHIEVEMENT_AWARD','PARTICIPATION_CERTIFICATE'
  );
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE transcript_status AS ENUM (
    'DRAFT','PENDING_APPROVAL','APPROVED','ISSUED','REVOKED','SUPERSEDED'
  );
EXCEPTION WHEN duplicate_object THEN null; END $$;

DO $$ BEGIN
  CREATE TYPE grading_method AS ENUM (
    'PERCENTAGE','LETTER_GRADE','GPA','COMPETENCY','PASS_FAIL','CLASSIFICATION'
  );
EXCEPTION WHEN duplicate_object THEN null; END $$;

CREATE TABLE IF NOT EXISTS graduation_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title VARCHAR(200) NOT NULL,
  academic_year VARCHAR(30) NOT NULL,
  description TEXT,
  ceremony_date TIMESTAMPTZ NOT NULL,
  registration_opening_date TIMESTAMPTZ,
  registration_closing_date TIMESTAMPTZ,
  venue VARCHAR(300) NOT NULL,
  status graduation_status NOT NULL DEFAULT 'DRAFT',
  registration_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  maximum_guests INTEGER NOT NULL DEFAULT 2 CHECK (maximum_guests >= 0),
  graduate_list_published BOOLEAN NOT NULL DEFAULT FALSE,
  published_at TIMESTAMPTZ,
  created_by VARCHAR(120),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS graduation_programme_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  graduation_event_id UUID NOT NULL REFERENCES graduation_events(id) ON DELETE CASCADE,
  sort_order INTEGER NOT NULL DEFAULT 1,
  time_label VARCHAR(40) NOT NULL,
  title VARCHAR(200) NOT NULL,
  speaker_or_lead VARCHAR(160),
  item_type VARCHAR(40) NOT NULL DEFAULT 'CEREMONY',
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS graduate_eligibility (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  graduation_event_id UUID NOT NULL REFERENCES graduation_events(id) ON DELETE CASCADE,
  student_id VARCHAR(100) NOT NULL,
  student_name VARCHAR(220),
  programme_id VARCHAR(100) NOT NULL,
  programme_name VARCHAR(220),
  status graduate_eligibility_status NOT NULL DEFAULT 'PENDING_REVIEW',
  completed_units INTEGER NOT NULL DEFAULT 0 CHECK (completed_units >= 0),
  required_units INTEGER NOT NULL DEFAULT 0 CHECK (required_units >= 0),
  outstanding_units INTEGER NOT NULL DEFAULT 0 CHECK (outstanding_units >= 0),
  outstanding_assessments INTEGER NOT NULL DEFAULT 0 CHECK (outstanding_assessments >= 0),
  outstanding_examinations INTEGER NOT NULL DEFAULT 0 CHECK (outstanding_examinations >= 0),
  final_results_approved BOOLEAN NOT NULL DEFAULT FALSE,
  programme_completion_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
  award_classification VARCHAR(100),
  reasons JSONB NOT NULL DEFAULT '[]'::jsonb,
  review_notes TEXT,
  approved_by VARCHAR(100),
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT graduate_eligibility_event_student_uq UNIQUE (graduation_event_id, student_id)
);

CREATE TABLE IF NOT EXISTS graduation_registrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  graduation_event_id UUID NOT NULL REFERENCES graduation_events(id) ON DELETE RESTRICT,
  student_id VARCHAR(100) NOT NULL,
  student_name VARCHAR(220),
  status graduation_registration_status NOT NULL DEFAULT 'SUBMITTED',
  attendance_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
  guest_count INTEGER NOT NULL DEFAULT 0 CHECK (guest_count >= 0),
  gown_size VARCHAR(20),
  seat_number VARCHAR(40),
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_by VARCHAR(100),
  reviewed_at TIMESTAMPTZ,
  remarks TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT graduation_registration_event_student_uq UNIQUE (graduation_event_id, student_id)
);

CREATE TABLE IF NOT EXISTS graduation_clearances (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  registration_id UUID NOT NULL REFERENCES graduation_registrations(id) ON DELETE CASCADE,
  department graduation_clearance_department NOT NULL,
  status graduation_clearance_status NOT NULL DEFAULT 'PENDING',
  reviewed_by VARCHAR(100),
  reviewed_at TIMESTAMPTZ,
  remarks TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT graduation_clearance_registration_department_uq UNIQUE (registration_id, department)
);

CREATE TABLE IF NOT EXISTS certificate_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  certificate_number VARCHAR(100) NOT NULL UNIQUE,
  student_id VARCHAR(100) NOT NULL,
  qualification_id VARCHAR(100) NOT NULL,
  awarding_body_id VARCHAR(100),
  graduation_event_id UUID,
  replaced_from_id UUID,
  template_id VARCHAR(100) NOT NULL DEFAULT 'tpl-hitech-diploma-a4',
  certificate_type certificate_type NOT NULL,
  status certificate_status NOT NULL DEFAULT 'DRAFT',
  student_name VARCHAR(250) NOT NULL,
  qualification_name VARCHAR(250) NOT NULL,
  awarding_body_name VARCHAR(200),
  award_classification VARCHAR(100),
  programme_code VARCHAR(20) NOT NULL DEFAULT 'GEN',
  issue_date TIMESTAMPTZ,
  completion_date TIMESTAMPTZ,
  document_storage_key TEXT,
  verification_token_hash VARCHAR(128) UNIQUE,
  document_hash VARCHAR(128),
  approved_by VARCHAR(100),
  approved_at TIMESTAMPTZ,
  issued_by VARCHAR(100),
  issued_at TIMESTAMPTZ,
  revoked_by VARCHAR(100),
  revoked_at TIMESTAMPTZ,
  revocation_reason TEXT,
  correction_note TEXT,
  created_by VARCHAR(100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS certificate_number_sequences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  institution_code VARCHAR(10) NOT NULL,
  academic_year INTEGER NOT NULL,
  programme_code VARCHAR(15) NOT NULL,
  last_sequence BIGINT NOT NULL DEFAULT 0 CHECK (last_sequence >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT certificate_sequence_scope_uq UNIQUE (institution_code, academic_year, programme_code)
);

CREATE TABLE IF NOT EXISTS certificate_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  certificate_id UUID NOT NULL REFERENCES certificate_records(id) ON DELETE CASCADE,
  action VARCHAR(80) NOT NULL,
  previous_status VARCHAR(40),
  new_status VARCHAR(40),
  actor_uid VARCHAR(120),
  reason TEXT,
  document_hash VARCHAR(128),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS grading_schemes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(150) NOT NULL,
  code VARCHAR(50) NOT NULL UNIQUE,
  programme_id VARCHAR(100),
  qualification_id VARCHAR(100),
  method grading_method NOT NULL,
  maximum_score NUMERIC(7,2) NOT NULL DEFAULT 100,
  passing_score NUMERIC(7,2) NOT NULL DEFAULT 40,
  maximum_grade_points NUMERIC(5,2),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by VARCHAR(120),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS grading_scheme_bands (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  grading_scheme_id UUID NOT NULL REFERENCES grading_schemes(id) ON DELETE CASCADE,
  grade VARCHAR(10) NOT NULL,
  minimum_score NUMERIC(7,2) NOT NULL CHECK (minimum_score >= 0),
  maximum_score NUMERIC(7,2) NOT NULL,
  grade_points NUMERIC(5,2),
  description VARCHAR(200),
  passing BOOLEAN NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT grade_band_range_ck CHECK (minimum_score <= maximum_score),
  CONSTRAINT grading_scheme_band_grade_uq UNIQUE (grading_scheme_id, grade)
);

CREATE TABLE IF NOT EXISTS academic_transcripts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transcript_number VARCHAR(100) NOT NULL UNIQUE,
  student_id VARCHAR(100) NOT NULL,
  student_name VARCHAR(220) NOT NULL DEFAULT 'Student',
  admission_number VARCHAR(100) NOT NULL DEFAULT '',
  programme_id VARCHAR(100) NOT NULL,
  qualification_name VARCHAR(250) NOT NULL,
  programme_name VARCHAR(250) NOT NULL,
  transcript_type VARCHAR(20) NOT NULL DEFAULT 'INTERIM',
  grading_scheme_id UUID,
  status transcript_status NOT NULL DEFAULT 'DRAFT',
  cumulative_gpa NUMERIC(6,3),
  cumulative_average NUMERIC(7,2),
  classification VARCHAR(100),
  purpose TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  superseded_by_id UUID,
  document_storage_key TEXT,
  document_hash VARCHAR(128),
  verification_token_hash VARCHAR(128) UNIQUE,
  requested_by VARCHAR(120),
  prepared_by VARCHAR(120),
  approved_by VARCHAR(100),
  approved_at TIMESTAMPTZ,
  issued_by VARCHAR(120),
  issued_at TIMESTAMPTZ,
  correction_request_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS transcript_semester_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transcript_id UUID NOT NULL REFERENCES academic_transcripts(id) ON DELETE CASCADE,
  academic_year VARCHAR(30) NOT NULL,
  semester VARCHAR(50) NOT NULL,
  credits_attempted NUMERIC(8,2) NOT NULL CHECK (credits_attempted >= 0),
  credits_earned NUMERIC(8,2) NOT NULL CHECK (credits_earned >= 0),
  semester_gpa NUMERIC(6,3),
  average_score NUMERIC(7,2),
  approved BOOLEAN NOT NULL DEFAULT FALSE,
  CONSTRAINT transcript_semester_uq UNIQUE (transcript_id, academic_year, semester)
);

CREATE TABLE IF NOT EXISTS transcript_unit_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transcript_id UUID NOT NULL REFERENCES academic_transcripts(id) ON DELETE CASCADE,
  source_result_id VARCHAR(120),
  source_result_version INTEGER NOT NULL DEFAULT 1,
  unit_id VARCHAR(100) NOT NULL,
  unit_code VARCHAR(40) NOT NULL,
  unit_name VARCHAR(220) NOT NULL,
  academic_year VARCHAR(30) NOT NULL,
  semester VARCHAR(50) NOT NULL,
  credit_units NUMERIC(6,2) NOT NULL,
  coursework_score NUMERIC(7,2),
  examination_score NUMERIC(7,2),
  final_score NUMERIC(7,2),
  grade VARCHAR(20),
  grade_points NUMERIC(5,2),
  result_status VARCHAR(30) NOT NULL,
  attempt_type VARCHAR(30) NOT NULL DEFAULT 'REGULAR',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS transcript_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transcript_id UUID NOT NULL REFERENCES academic_transcripts(id) ON DELETE CASCADE,
  action VARCHAR(80) NOT NULL,
  previous_status VARCHAR(40),
  new_status VARCHAR(40),
  actor_uid VARCHAR(120),
  reason TEXT,
  document_hash VARCHAR(128),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
