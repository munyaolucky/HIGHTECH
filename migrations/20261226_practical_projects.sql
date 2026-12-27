-- HIGHTECH INTERNATIONAL COLLEGE — Examination Management System
-- Practical Project Tasks, Submissions, Versions, Reviews & AI Suggestions (Part 9B)
--
-- DBA NOTE: Apply AFTER 20261225_practical_examinations.sql. AI suggestions
-- always require explicit human assessor review and never finalize official marks.

BEGIN;

CREATE TABLE IF NOT EXISTS practical_project_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  assessment_id UUID NOT NULL REFERENCES practical_assessments(id) ON DELETE RESTRICT,
  title VARCHAR(200) NOT NULL,
  instructions TEXT NOT NULL,
  submission_type VARCHAR(30) NOT NULL DEFAULT 'FILE'
    CHECK (submission_type IN ('FILE', 'TEXT', 'CODE', 'URL', 'MULTIPLE_FILES')),
  maximum_file_size_mb INTEGER NOT NULL DEFAULT 20 CHECK (maximum_file_size_mb > 0),
  allowed_extensions TEXT[] NOT NULL DEFAULT '{}',
  maximum_marks NUMERIC(8,2) NOT NULL CHECK (maximum_marks > 0),
  due_at TIMESTAMPTZ,
  sequence_number INTEGER NOT NULL DEFAULT 1,
  created_by UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (assessment_id, sequence_number)
);

CREATE TABLE IF NOT EXISTS practical_project_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  task_id UUID NOT NULL REFERENCES practical_project_tasks(id) ON DELETE RESTRICT,
  student_id UUID NOT NULL,
  submission_status VARCHAR(30) NOT NULL DEFAULT 'DRAFT'
    CHECK (submission_status IN ('DRAFT', 'SUBMITTED', 'UNDER_REVIEW', 'RETURNED', 'RESUBMITTED', 'ASSESSED', 'WITHDRAWN')),
  submission_text TEXT,
  submission_url TEXT,
  latest_version INTEGER NOT NULL DEFAULT 0 CHECK (latest_version >= 0),
  submitted_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (task_id, student_id)
);

CREATE TABLE IF NOT EXISTS practical_project_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id UUID NOT NULL REFERENCES practical_project_submissions(id) ON DELETE RESTRICT,
  version_number INTEGER NOT NULL CHECK (version_number > 0),
  document_id UUID,
  content_snapshot TEXT,
  change_description TEXT,
  submitted_by UUID NOT NULL,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (submission_id, version_number)
);

CREATE TABLE IF NOT EXISTS practical_project_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id UUID NOT NULL REFERENCES practical_project_submissions(id) ON DELETE RESTRICT,
  version_id UUID NOT NULL REFERENCES practical_project_versions(id) ON DELETE RESTRICT,
  assessor_id UUID NOT NULL,
  review_status VARCHAR(30) NOT NULL DEFAULT 'PENDING'
    CHECK (review_status IN ('PENDING', 'IN_PROGRESS', 'COMPLETED', 'RETURNED')),
  marks_awarded NUMERIC(8,2) CHECK (marks_awarded >= 0),
  maximum_marks NUMERIC(8,2) NOT NULL CHECK (maximum_marks > 0),
  feedback TEXT,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (version_id, assessor_id),
  CHECK (marks_awarded IS NULL OR marks_awarded <= maximum_marks)
);

CREATE TABLE IF NOT EXISTS practical_similarity_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id UUID NOT NULL REFERENCES practical_project_submissions(id) ON DELETE RESTRICT,
  version_id UUID NOT NULL REFERENCES practical_project_versions(id) ON DELETE RESTRICT,
  review_status VARCHAR(20) NOT NULL DEFAULT 'PENDING'
    CHECK (review_status IN ('PENDING', 'COMPLETED', 'FAILED', 'DISMISSED')),
  similarity_percentage NUMERIC(5,2)
    CHECK (similarity_percentage IS NULL OR (similarity_percentage >= 0 AND similarity_percentage <= 100)),
  provider VARCHAR(100),
  external_reference VARCHAR(200),
  reviewed_by UUID,
  reviewed_at TIMESTAMPTZ,
  reviewer_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS practical_project_ai_suggestions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  submission_id UUID NOT NULL REFERENCES practical_project_submissions(id) ON DELETE RESTRICT,
  version_id UUID NOT NULL REFERENCES practical_project_versions(id) ON DELETE RESTRICT,
  suggestion_type VARCHAR(40) NOT NULL
    CHECK (suggestion_type IN ('RUBRIC_ALIGNMENT', 'FEEDBACK', 'CODE_REVIEW', 'DOCUMENT_REVIEW', 'SIMILARITY_FLAG')),
  suggestion JSONB NOT NULL,
  model_name VARCHAR(120),
  human_review_status VARCHAR(20) NOT NULL DEFAULT 'PENDING'
    CHECK (human_review_status IN ('PENDING', 'ACCEPTED', 'REJECTED', 'MODIFIED')),
  reviewed_by UUID,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_project_tasks_assessment ON practical_project_tasks(assessment_id);
CREATE INDEX IF NOT EXISTS idx_project_submissions_task ON practical_project_submissions(task_id);
CREATE INDEX IF NOT EXISTS idx_project_submissions_student ON practical_project_submissions(student_id);
CREATE INDEX IF NOT EXISTS idx_project_versions_submission ON practical_project_versions(submission_id);
CREATE INDEX IF NOT EXISTS idx_project_reviews_submission ON practical_project_reviews(submission_id);
CREATE INDEX IF NOT EXISTS idx_project_similarity_submission ON practical_similarity_reviews(submission_id);
CREATE INDEX IF NOT EXISTS idx_project_ai_submission ON practical_project_ai_suggestions(submission_id);

COMMIT;
