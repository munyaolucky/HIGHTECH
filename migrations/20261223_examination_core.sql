-- HIGHTECH INTERNATIONAL COLLEGE — Examination Management System
-- Core Examination Tables (Part 3)
--
-- DBA NOTE: Do NOT execute DDL from the runtime DML-only app user.
-- Review and reconcile foreign keys for student_id, unit_id, academic_year_id,
-- semester_id, department_id, course_id, and staff actor IDs against the live
-- Drizzle schema before applying in PostgreSQL.

BEGIN;

CREATE EXTENSION IF NOT EXISTS pgcrypto;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'examination_mode') THEN
    CREATE TYPE examination_mode AS ENUM ('ONLINE', 'PHYSICAL', 'PRACTICAL', 'ORAL', 'HYBRID');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'examination_status') THEN
    CREATE TYPE examination_status AS ENUM (
      'DRAFT', 'PENDING_APPROVAL', 'APPROVED', 'SCHEDULED',
      'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'ARCHIVED'
    );
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'examination_question_type') THEN
    CREATE TYPE examination_question_type AS ENUM (
      'SINGLE_CHOICE', 'MULTIPLE_CHOICE', 'TRUE_FALSE', 'SHORT_ANSWER',
      'ESSAY', 'NUMERICAL', 'MATCHING', 'ORDERING', 'FILL_BLANK',
      'FILE_UPLOAD', 'PROGRAMMING', 'PRACTICAL'
    );
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'examination_question_difficulty') THEN
    CREATE TYPE examination_question_difficulty AS ENUM ('EASY', 'MEDIUM', 'HARD', 'ADVANCED');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'examination_paper_status') THEN
    CREATE TYPE examination_paper_status AS ENUM (
      'DRAFT', 'SUBMITTED', 'UNDER_MODERATION', 'REVISION_REQUIRED',
      'APPROVED', 'LOCKED', 'ARCHIVED'
    );
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'examination_attempt_status') THEN
    CREATE TYPE examination_attempt_status AS ENUM (
      'NOT_STARTED', 'IN_PROGRESS', 'SUBMITTED', 'AUTO_SUBMITTED', 'EXPIRED', 'VOIDED'
    );
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'examination_answer_status') THEN
    CREATE TYPE examination_answer_status AS ENUM ('UNANSWERED', 'ANSWERED', 'FLAGGED', 'REVIEWED');
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'examination_audit_action') THEN
    CREATE TYPE examination_audit_action AS ENUM (
      'CREATED', 'UPDATED', 'VIEWED', 'APPROVED', 'REJECTED', 'STARTED',
      'ANSWER_SAVED', 'SUBMITTED', 'MARKED', 'PUBLISHED', 'CANCELLED',
      'EXPORTED', 'ACCESSED'
    );
  END IF;
END $$;

CREATE TABLE IF NOT EXISTS examination_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(180) NOT NULL,
  code VARCHAR(60) NOT NULL UNIQUE,
  academic_year_id UUID NOT NULL,
  semester_id UUID NOT NULL,
  description TEXT,
  start_date TIMESTAMPTZ NOT NULL,
  end_date TIMESTAMPTZ NOT NULL,
  registration_deadline TIMESTAMPTZ,
  status VARCHAR(30) NOT NULL DEFAULT 'DRAFT',
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  created_by UUID NOT NULL,
  updated_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT exam_session_dates_check CHECK (end_date > start_date)
);

CREATE INDEX IF NOT EXISTS exam_sessions_academic_year_idx ON examination_sessions(academic_year_id);
CREATE INDEX IF NOT EXISTS exam_sessions_semester_idx ON examination_sessions(semester_id);
CREATE INDEX IF NOT EXISTS exam_sessions_status_idx ON examination_sessions(status);

CREATE TABLE IF NOT EXISTS examination_question_banks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(180) NOT NULL,
  code VARCHAR(60) NOT NULL,
  description TEXT,
  department_id UUID,
  course_id UUID,
  unit_id UUID NOT NULL,
  is_shared BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS exam_question_banks_unit_idx ON examination_question_banks(unit_id);
CREATE INDEX IF NOT EXISTS exam_question_banks_department_idx ON examination_question_banks(department_id);

CREATE TABLE IF NOT EXISTS examination_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question_bank_id UUID NOT NULL REFERENCES examination_question_banks(id) ON DELETE RESTRICT,
  question_code VARCHAR(80),
  type examination_question_type NOT NULL,
  difficulty examination_question_difficulty NOT NULL DEFAULT 'MEDIUM',
  question_text TEXT NOT NULL,
  instructions TEXT,
  explanation TEXT,
  marks INTEGER NOT NULL CHECK (marks > 0),
  negative_marks INTEGER NOT NULL DEFAULT 0 CHECK (negative_marks >= 0),
  topic VARCHAR(180),
  learning_outcome TEXT,
  attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID NOT NULL,
  updated_by UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS exam_questions_bank_idx ON examination_questions(question_bank_id);
CREATE INDEX IF NOT EXISTS exam_questions_type_idx ON examination_questions(type);
CREATE INDEX IF NOT EXISTS exam_questions_difficulty_idx ON examination_questions(difficulty);

CREATE TABLE IF NOT EXISTS examination_question_options (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id UUID NOT NULL REFERENCES examination_questions(id) ON DELETE CASCADE,
  option_code VARCHAR(20) NOT NULL,
  option_text TEXT NOT NULL,
  display_order INTEGER NOT NULL DEFAULT 1,
  is_correct BOOLEAN NOT NULL DEFAULT FALSE,
  explanation TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS exam_question_options_question_idx ON examination_question_options(question_id);

CREATE TABLE IF NOT EXISTS examination_papers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES examination_sessions(id) ON DELETE RESTRICT,
  unit_id UUID NOT NULL,
  paper_code VARCHAR(80) NOT NULL,
  title VARCHAR(200) NOT NULL,
  instructions TEXT,
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0),
  total_marks INTEGER NOT NULL CHECK (total_marks > 0),
  pass_marks INTEGER NOT NULL CHECK (pass_marks >= 0 AND pass_marks <= total_marks),
  version INTEGER NOT NULL DEFAULT 1,
  status examination_paper_status NOT NULL DEFAULT 'DRAFT',
  is_locked BOOLEAN NOT NULL DEFAULT FALSE,
  submitted_by UUID,
  approved_by UUID,
  approved_at TIMESTAMPTZ,
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS exam_papers_session_idx ON examination_papers(session_id);
CREATE INDEX IF NOT EXISTS exam_papers_unit_idx ON examination_papers(unit_id);
CREATE INDEX IF NOT EXISTS exam_papers_status_idx ON examination_papers(status);

CREATE TABLE IF NOT EXISTS examination_paper_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  paper_id UUID NOT NULL REFERENCES examination_papers(id) ON DELETE CASCADE,
  question_id UUID NOT NULL REFERENCES examination_questions(id) ON DELETE RESTRICT,
  section_name VARCHAR(100),
  question_number INTEGER NOT NULL,
  marks_override INTEGER,
  is_compulsory BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS exam_paper_questions_paper_idx ON examination_paper_questions(paper_id);
CREATE INDEX IF NOT EXISTS exam_paper_questions_question_idx ON examination_paper_questions(question_id);

CREATE TABLE IF NOT EXISTS examinations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES examination_sessions(id) ON DELETE RESTRICT,
  paper_id UUID REFERENCES examination_papers(id) ON DELETE RESTRICT,
  unit_id UUID NOT NULL,
  title VARCHAR(200) NOT NULL,
  examination_code VARCHAR(80) NOT NULL UNIQUE,
  mode examination_mode NOT NULL,
  status examination_status NOT NULL DEFAULT 'DRAFT',
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0),
  total_marks INTEGER NOT NULL CHECK (total_marks > 0),
  pass_marks INTEGER NOT NULL CHECK (pass_marks >= 0 AND pass_marks <= total_marks),
  start_time TIMESTAMPTZ NOT NULL,
  end_time TIMESTAMPTZ NOT NULL,
  instructions TEXT,
  allow_navigation BOOLEAN NOT NULL DEFAULT TRUE,
  allow_review BOOLEAN NOT NULL DEFAULT TRUE,
  randomise_questions BOOLEAN NOT NULL DEFAULT FALSE,
  randomise_options BOOLEAN NOT NULL DEFAULT FALSE,
  auto_submit BOOLEAN NOT NULL DEFAULT TRUE,
  approved_by UUID,
  approved_at TIMESTAMPTZ,
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT examination_times_check CHECK (end_time > start_time)
);

CREATE INDEX IF NOT EXISTS examinations_session_idx ON examinations(session_id);
CREATE INDEX IF NOT EXISTS examinations_unit_idx ON examinations(unit_id);
CREATE INDEX IF NOT EXISTS examinations_status_idx ON examinations(status);
CREATE INDEX IF NOT EXISTS examinations_start_time_idx ON examinations(start_time);

CREATE TABLE IF NOT EXISTS exam_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  examination_id UUID NOT NULL REFERENCES examinations(id) ON DELETE RESTRICT,
  student_id UUID NOT NULL,
  attempt_number INTEGER NOT NULL DEFAULT 1 CHECK (attempt_number > 0),
  status examination_attempt_status NOT NULL DEFAULT 'NOT_STARTED',
  started_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  submitted_at TIMESTAMPTZ,
  last_saved_at TIMESTAMPTZ,
  allocated_extra_minutes INTEGER NOT NULL DEFAULT 0,
  submission_reference VARCHAR(120),
  ip_address_hash VARCHAR(128),
  device_reference VARCHAR(120),
  is_reviewed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (examination_id, student_id, attempt_number),
  UNIQUE (submission_reference)
);

CREATE INDEX IF NOT EXISTS exam_attempts_student_idx ON exam_attempts(student_id);
CREATE INDEX IF NOT EXISTS exam_attempts_exam_idx ON exam_attempts(examination_id);
CREATE INDEX IF NOT EXISTS exam_attempts_status_idx ON exam_attempts(status);

CREATE TABLE IF NOT EXISTS exam_answers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id UUID NOT NULL REFERENCES exam_attempts(id) ON DELETE CASCADE,
  question_id UUID NOT NULL,
  answer JSONB NOT NULL,
  status examination_answer_status NOT NULL DEFAULT 'ANSWERED',
  revision INTEGER NOT NULL DEFAULT 1 CHECK (revision > 0),
  marks_awarded INTEGER,
  lecturer_feedback VARCHAR(3000),
  first_saved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_saved_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (attempt_id, question_id)
);

CREATE INDEX IF NOT EXISTS exam_answers_attempt_idx ON exam_answers(attempt_id);

CREATE TABLE IF NOT EXISTS exam_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  attempt_id UUID NOT NULL UNIQUE REFERENCES exam_attempts(id) ON DELETE RESTRICT,
  submission_reference VARCHAR(120) NOT NULL UNIQUE,
  total_questions INTEGER NOT NULL,
  answered_questions INTEGER NOT NULL,
  unanswered_questions INTEGER NOT NULL,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  submission_hash VARCHAR(128) NOT NULL,
  confirmation_data JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE IF NOT EXISTS examination_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id UUID,
  action examination_audit_action NOT NULL,
  entity_type VARCHAR(100) NOT NULL,
  entity_id UUID,
  description TEXT,
  old_values JSONB,
  new_values JSONB,
  request_id VARCHAR(120),
  ip_address_hash VARCHAR(128),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS exam_audit_actor_idx ON examination_audit_logs(actor_id);
CREATE INDEX IF NOT EXISTS exam_audit_entity_idx ON examination_audit_logs(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS exam_audit_action_idx ON examination_audit_logs(action);
CREATE INDEX IF NOT EXISTS exam_audit_created_idx ON examination_audit_logs(created_at);

COMMIT;
