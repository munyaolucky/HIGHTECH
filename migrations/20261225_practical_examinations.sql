-- HIGHTECH INTERNATIONAL COLLEGE — Examination Management System
-- Practical Examinations, Stations, Competencies, Attendance & Evidence (Part 8B)
--
-- DBA NOTE: Apply AFTER 20261223_examination_core.sql and
-- 20261224_examination_operations.sql. Link document_id to the live private
-- document-storage table once confirmed.

BEGIN;

CREATE TABLE IF NOT EXISTS practical_assessments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  examination_id UUID REFERENCES examinations(id) ON DELETE RESTRICT,
  title VARCHAR(200) NOT NULL,
  description TEXT,
  unit_id UUID NOT NULL,
  academic_year_id UUID NOT NULL,
  semester_id UUID NOT NULL,
  assessment_type VARCHAR(30) NOT NULL
    CHECK (assessment_type IN ('LABORATORY', 'WORKSHOP', 'FIELDWORK', 'PROJECT', 'DEMONSTRATION', 'SIMULATION', 'ORAL_PRACTICAL')),
  status VARCHAR(30) NOT NULL DEFAULT 'DRAFT'
    CHECK (status IN ('DRAFT', 'SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'MARKING', 'MODERATED', 'APPROVED', 'CANCELLED')),
  start_at TIMESTAMPTZ NOT NULL,
  end_at TIMESTAMPTZ NOT NULL,
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0),
  total_marks NUMERIC(8,2) NOT NULL CHECK (total_marks > 0),
  pass_marks NUMERIC(8,2) NOT NULL CHECK (pass_marks >= 0 AND pass_marks <= total_marks),
  instructions TEXT,
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (end_at > start_at)
);

CREATE INDEX IF NOT EXISTS idx_practical_assessment_unit ON practical_assessments(unit_id);
CREATE INDEX IF NOT EXISTS idx_practical_assessment_status ON practical_assessments(status);

CREATE TABLE IF NOT EXISTS practical_assessment_stations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id UUID NOT NULL REFERENCES practical_assessments(id) ON DELETE RESTRICT,
  room_id UUID REFERENCES examination_rooms(id) ON DELETE RESTRICT,
  station_code VARCHAR(50) NOT NULL,
  station_name VARCHAR(150) NOT NULL,
  equipment_description TEXT,
  capacity INTEGER NOT NULL DEFAULT 1 CHECK (capacity > 0),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (assessment_id, station_code)
);

CREATE TABLE IF NOT EXISTS practical_assessment_competencies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id UUID NOT NULL REFERENCES practical_assessments(id) ON DELETE RESTRICT,
  competency_code VARCHAR(50),
  competency_name VARCHAR(200) NOT NULL,
  description TEXT,
  maximum_marks NUMERIC(8,2) NOT NULL CHECK (maximum_marks > 0),
  weight NUMERIC(8,2) NOT NULL DEFAULT 1 CHECK (weight > 0),
  sequence_number INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (assessment_id, sequence_number)
);

CREATE TABLE IF NOT EXISTS practical_candidate_allocations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id UUID NOT NULL REFERENCES practical_assessments(id) ON DELETE RESTRICT,
  student_id UUID NOT NULL,
  station_id UUID REFERENCES practical_assessment_stations(id) ON DELETE RESTRICT,
  allocation_status VARCHAR(20) NOT NULL DEFAULT 'ALLOCATED'
    CHECK (allocation_status IN ('ALLOCATED', 'CONFIRMED', 'WITHDRAWN', 'COMPLETED')),
  allocated_by UUID NOT NULL,
  allocated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (assessment_id, student_id)
);

CREATE TABLE IF NOT EXISTS practical_assessment_attendance (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id UUID NOT NULL REFERENCES practical_assessments(id) ON DELETE RESTRICT,
  student_id UUID NOT NULL,
  attendance_status VARCHAR(20) NOT NULL
    CHECK (attendance_status IN ('PRESENT', 'ABSENT', 'LATE', 'EXCUSED')),
  checked_in_at TIMESTAMPTZ,
  checked_out_at TIMESTAMPTZ,
  recorded_by UUID NOT NULL,
  remarks TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (assessment_id, student_id)
);

CREATE TABLE IF NOT EXISTS practical_assessment_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id UUID NOT NULL REFERENCES practical_assessments(id) ON DELETE RESTRICT,
  student_id UUID NOT NULL,
  total_marks NUMERIC(8,2) NOT NULL CHECK (total_marks > 0),
  awarded_marks NUMERIC(8,2) NOT NULL DEFAULT 0 CHECK (awarded_marks >= 0 AND awarded_marks <= total_marks),
  result_status VARCHAR(20) NOT NULL DEFAULT 'DRAFT'
    CHECK (result_status IN ('DRAFT', 'SUBMITTED', 'MODERATED', 'APPROVED')),
  assessed_by UUID NOT NULL,
  assessed_at TIMESTAMPTZ,
  feedback TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (assessment_id, student_id)
);

CREATE TABLE IF NOT EXISTS practical_competency_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  result_id UUID NOT NULL REFERENCES practical_assessment_results(id) ON DELETE RESTRICT,
  competency_id UUID NOT NULL REFERENCES practical_assessment_competencies(id) ON DELETE RESTRICT,
  awarded_marks NUMERIC(8,2) NOT NULL DEFAULT 0 CHECK (awarded_marks >= 0),
  maximum_marks NUMERIC(8,2) NOT NULL CHECK (maximum_marks > 0),
  assessor_comment TEXT,
  assessed_by UUID NOT NULL,
  assessed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (result_id, competency_id),
  CHECK (awarded_marks <= maximum_marks)
);

CREATE TABLE IF NOT EXISTS practical_assessment_evidence (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id UUID NOT NULL REFERENCES practical_assessments(id) ON DELETE RESTRICT,
  student_id UUID NOT NULL,
  result_id UUID REFERENCES practical_assessment_results(id) ON DELETE RESTRICT,
  document_id UUID,
  evidence_type VARCHAR(30) NOT NULL
    CHECK (evidence_type IN ('IMAGE', 'PDF', 'VIDEO', 'DOCUMENT', 'PROJECT_FILE', 'ASSESSOR_NOTE')),
  description TEXT,
  uploaded_by UUID NOT NULL,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  verification_status VARCHAR(20) NOT NULL DEFAULT 'PENDING'
    CHECK (verification_status IN ('PENDING', 'VERIFIED', 'REJECTED')),
  verified_by UUID,
  verified_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS practical_assessment_audit (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id UUID NOT NULL REFERENCES practical_assessments(id) ON DELETE RESTRICT,
  actor_id UUID NOT NULL,
  action VARCHAR(60) NOT NULL,
  entity_type VARCHAR(60),
  entity_id UUID,
  previous_value JSONB,
  new_value JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_practical_attendance_assessment ON practical_assessment_attendance(assessment_id);
CREATE INDEX IF NOT EXISTS idx_practical_results_assessment ON practical_assessment_results(assessment_id);
CREATE INDEX IF NOT EXISTS idx_practical_evidence_student ON practical_assessment_evidence(student_id);
CREATE INDEX IF NOT EXISTS idx_practical_audit_assessment ON practical_assessment_audit(assessment_id);

COMMIT;
