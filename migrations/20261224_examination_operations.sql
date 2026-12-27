-- HIGHTECH INTERNATIONAL COLLEGE — Examination Management System
-- Examination Operations, Rooms, Invigilators, Marking & Results (Part 7A)
--
-- DBA NOTE: Apply AFTER 20261223_examination_core.sql. Do NOT run DDL via
-- the DML-only runtime database user. Reconcile foreign keys for campus_id,
-- student_id, staff_id, created_by, and allocated_by against live tables.

BEGIN;

CREATE TABLE IF NOT EXISTS examination_rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campus_id UUID,
  building VARCHAR(150) NOT NULL,
  room_name VARCHAR(100) NOT NULL,
  room_code VARCHAR(50) NOT NULL UNIQUE,
  capacity INTEGER NOT NULL CHECK (capacity > 0),
  accessible BOOLEAN NOT NULL DEFAULT FALSE,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_exam_rooms_active ON examination_rooms(active);

CREATE TABLE IF NOT EXISTS examination_room_allocations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  examination_id UUID NOT NULL REFERENCES examinations(id) ON DELETE RESTRICT,
  room_id UUID NOT NULL REFERENCES examination_rooms(id) ON DELETE RESTRICT,
  allocated_capacity INTEGER NOT NULL CHECK (allocated_capacity > 0),
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (examination_id, room_id)
);

CREATE INDEX IF NOT EXISTS idx_exam_room_allocations_exam ON examination_room_allocations(examination_id);

CREATE TABLE IF NOT EXISTS examination_invigilators (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  examination_id UUID NOT NULL REFERENCES examinations(id) ON DELETE RESTRICT,
  room_id UUID NOT NULL REFERENCES examination_rooms(id) ON DELETE RESTRICT,
  staff_id UUID NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('CHIEF', 'ASSISTANT')),
  allocation_status VARCHAR(20) NOT NULL DEFAULT 'ALLOCATED'
    CHECK (allocation_status IN ('ALLOCATED', 'CONFIRMED', 'DECLINED', 'CANCELLED')),
  allocated_by UUID NOT NULL,
  allocated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (examination_id, room_id, staff_id)
);

CREATE INDEX IF NOT EXISTS idx_exam_invigilators_staff ON examination_invigilators(staff_id);
CREATE INDEX IF NOT EXISTS idx_exam_invigilators_exam ON examination_invigilators(examination_id);

CREATE TABLE IF NOT EXISTS examination_marking_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  examination_id UUID NOT NULL REFERENCES examinations(id) ON DELETE RESTRICT,
  attempt_id UUID NOT NULL REFERENCES exam_attempts(id) ON DELETE RESTRICT,
  student_id UUID NOT NULL,
  total_marks NUMERIC(8,2) NOT NULL CHECK (total_marks > 0),
  awarded_marks NUMERIC(8,2),
  marking_status VARCHAR(30) NOT NULL DEFAULT 'NOT_STARTED'
    CHECK (marking_status IN ('NOT_STARTED', 'IN_PROGRESS', 'SUBMITTED', 'MODERATED', 'APPROVED', 'RETURNED')),
  marked_by UUID,
  marked_at TIMESTAMPTZ,
  feedback TEXT,
  revision INTEGER NOT NULL DEFAULT 1 CHECK (revision > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (attempt_id),
  CHECK (awarded_marks IS NULL OR (awarded_marks >= 0 AND awarded_marks <= total_marks))
);

CREATE INDEX IF NOT EXISTS idx_exam_marking_status ON examination_marking_records(marking_status);
CREATE INDEX IF NOT EXISTS idx_exam_marking_exam ON examination_marking_records(examination_id);

CREATE TABLE IF NOT EXISTS examination_question_marks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  marking_record_id UUID NOT NULL REFERENCES examination_marking_records(id) ON DELETE RESTRICT,
  answer_id UUID NOT NULL REFERENCES exam_answers(id) ON DELETE RESTRICT,
  awarded_marks NUMERIC(8,2) NOT NULL DEFAULT 0 CHECK (awarded_marks >= 0),
  maximum_marks NUMERIC(8,2) NOT NULL CHECK (maximum_marks > 0),
  marker_comment TEXT,
  marked_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (marking_record_id, answer_id),
  CHECK (awarded_marks <= maximum_marks)
);

CREATE TABLE IF NOT EXISTS examination_result_batches (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  examination_id UUID NOT NULL REFERENCES examinations(id) ON DELETE RESTRICT,
  batch_number INTEGER NOT NULL CHECK (batch_number > 0),
  batch_status VARCHAR(30) NOT NULL DEFAULT 'DRAFT'
    CHECK (batch_status IN ('DRAFT', 'PENDING_MODERATION', 'MODERATED', 'APPROVED', 'PUBLISHED', 'RECALLED')),
  candidate_count INTEGER NOT NULL DEFAULT 0 CHECK (candidate_count >= 0),
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (examination_id, batch_number)
);

CREATE TABLE IF NOT EXISTS examination_result_approvals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id UUID NOT NULL REFERENCES examination_result_batches(id) ON DELETE RESTRICT,
  action VARCHAR(30) NOT NULL
    CHECK (action IN ('SUBMITTED', 'MODERATED', 'APPROVED', 'RETURNED', 'REJECTED')),
  actor_id UUID NOT NULL,
  remarks TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_exam_result_approvals_batch ON examination_result_approvals(batch_id);

CREATE TABLE IF NOT EXISTS examination_result_publications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id UUID NOT NULL REFERENCES examination_result_batches(id) ON DELETE RESTRICT,
  published_by UUID NOT NULL,
  publication_reference VARCHAR(100) NOT NULL UNIQUE,
  published_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  recalled_at TIMESTAMPTZ,
  recall_reason TEXT
);

CREATE TABLE IF NOT EXISTS examination_paper_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  paper_id UUID NOT NULL REFERENCES examination_papers(id) ON DELETE RESTRICT,
  version_number INTEGER NOT NULL CHECK (version_number > 0),
  snapshot JSONB NOT NULL,
  content_hash VARCHAR(128) NOT NULL,
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (paper_id, version_number)
);

COMMIT;
