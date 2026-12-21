-- Additive migration for HI-TECH College Learning & Communication System
-- Safe to run repeatedly (idempotent CREATE TABLE IF NOT EXISTS / CREATE INDEX IF NOT EXISTS)

CREATE TABLE IF NOT EXISTS learning_courses (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  department_id TEXT,
  campus_id TEXT,
  programme_name TEXT NOT NULL DEFAULT '',
  lecturer_user_id TEXT NOT NULL,
  lecturer_name TEXT NOT NULL,
  delivery_mode TEXT NOT NULL DEFAULT 'HYBRID',
  academic_term TEXT NOT NULL DEFAULT '2026/2027 Trimester 1',
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS lc_courses_dept_idx ON learning_courses(department_id);
CREATE INDEX IF NOT EXISTS lc_courses_lecturer_idx ON learning_courses(lecturer_user_id);

CREATE TABLE IF NOT EXISTS learning_course_lessons (
  id TEXT PRIMARY KEY,
  course_id TEXT NOT NULL REFERENCES learning_courses(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  delivery_mode TEXT NOT NULL DEFAULT 'HYBRID',
  lesson_date TEXT NOT NULL DEFAULT '',
  duration_minutes INTEGER NOT NULL DEFAULT 60,
  meeting_url TEXT,
  recorded_video_url TEXT,
  room_name TEXT,
  topic_covered TEXT NOT NULL DEFAULT '',
  sort_order INTEGER NOT NULL DEFAULT 1,
  is_published BOOLEAN NOT NULL DEFAULT FALSE,
  created_by_user_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS lc_course_lessons_course_idx ON learning_course_lessons(course_id);

CREATE TABLE IF NOT EXISTS learning_materials (
  id TEXT PRIMARY KEY,
  course_id TEXT NOT NULL REFERENCES learning_courses(id) ON DELETE CASCADE,
  lesson_id TEXT REFERENCES learning_course_lessons(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  material_type TEXT NOT NULL DEFAULT 'PDF',
  file_url TEXT NOT NULL,
  file_size_bytes INTEGER,
  download_count INTEGER NOT NULL DEFAULT 0,
  uploaded_by_user_id TEXT NOT NULL,
  uploaded_by_name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS lc_materials_course_idx ON learning_materials(course_id);

CREATE TABLE IF NOT EXISTS virtual_class_sessions (
  id TEXT PRIMARY KEY,
  course_id TEXT NOT NULL REFERENCES learning_courses(id) ON DELETE CASCADE,
  lesson_id TEXT REFERENCES learning_course_lessons(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  host_user_id TEXT NOT NULL,
  host_name TEXT NOT NULL,
  meeting_provider TEXT NOT NULL DEFAULT 'INTERNAL',
  meeting_url TEXT NOT NULL,
  recorded_url TEXT,
  whiteboard_url TEXT,
  screen_share_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'SCHEDULED',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS lc_virtual_sessions_course_idx ON virtual_class_sessions(course_id);

CREATE TABLE IF NOT EXISTS virtual_class_participants (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES virtual_class_sessions(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  user_name TEXT NOT NULL,
  user_role TEXT NOT NULL,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  left_at TIMESTAMPTZ,
  duration_minutes INTEGER NOT NULL DEFAULT 0,
  participated BOOLEAN NOT NULL DEFAULT TRUE
);
CREATE INDEX IF NOT EXISTS lc_virtual_participants_session_idx ON virtual_class_participants(session_id);

CREATE TABLE IF NOT EXISTS physical_classrooms (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  campus_id TEXT NOT NULL DEFAULT 'cmp-nairobi',
  room_type TEXT NOT NULL DEFAULT 'LECTURE_HALL',
  capacity INTEGER NOT NULL DEFAULT 40,
  equipment_summary TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'AVAILABLE'
);

CREATE TABLE IF NOT EXISTS physical_class_sessions (
  id TEXT PRIMARY KEY,
  course_id TEXT NOT NULL REFERENCES learning_courses(id) ON DELETE CASCADE,
  classroom_id TEXT NOT NULL REFERENCES physical_classrooms(id),
  lecturer_user_id TEXT NOT NULL,
  lecturer_name TEXT NOT NULL,
  title TEXT NOT NULL,
  session_date TEXT NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  topic_covered TEXT NOT NULL DEFAULT '',
  qr_checkin_code TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'SCHEDULED',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS lc_physical_sessions_course_idx ON physical_class_sessions(course_id);
CREATE INDEX IF NOT EXISTS lc_physical_sessions_room_idx ON physical_class_sessions(classroom_id);

CREATE TABLE IF NOT EXISTS learning_attendance (
  id TEXT PRIMARY KEY,
  course_id TEXT NOT NULL REFERENCES learning_courses(id) ON DELETE CASCADE,
  lesson_id TEXT,
  virtual_session_id TEXT,
  physical_session_id TEXT,
  student_user_id TEXT NOT NULL,
  student_name TEXT NOT NULL,
  student_reg_no TEXT NOT NULL DEFAULT '',
  delivery_mode TEXT NOT NULL DEFAULT 'PHYSICAL',
  attendance_method TEXT NOT NULL DEFAULT 'LECTURER_ROLL',
  status TEXT NOT NULL DEFAULT 'PRESENT',
  duration_minutes INTEGER NOT NULL DEFAULT 60,
  marked_by_user_id TEXT NOT NULL,
  marked_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS lc_attendance_course_idx ON learning_attendance(course_id);
CREATE INDEX IF NOT EXISTS lc_attendance_student_idx ON learning_attendance(student_user_id);

CREATE TABLE IF NOT EXISTS academic_discussions (
  id TEXT PRIMARY KEY,
  course_id TEXT REFERENCES learning_courses(id) ON DELETE SET NULL,
  department_id TEXT,
  author_user_id TEXT NOT NULL,
  author_name TEXT NOT NULL,
  author_role TEXT NOT NULL,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'COURSE',
  is_anonymous BOOLEAN NOT NULL DEFAULT FALSE,
  is_pinned BOOLEAN NOT NULL DEFAULT FALSE,
  is_closed BOOLEAN NOT NULL DEFAULT FALSE,
  is_hidden BOOLEAN NOT NULL DEFAULT FALSE,
  is_reported BOOLEAN NOT NULL DEFAULT FALSE,
  report_count INTEGER NOT NULL DEFAULT 0,
  poll_question TEXT,
  poll_options JSONB NOT NULL DEFAULT '[]'::jsonb,
  attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  participation_marks INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS lc_discussions_course_idx ON academic_discussions(course_id);
CREATE INDEX IF NOT EXISTS lc_discussions_pinned_idx ON academic_discussions(is_pinned);

CREATE TABLE IF NOT EXISTS academic_discussion_replies (
  id TEXT PRIMARY KEY,
  discussion_id TEXT NOT NULL REFERENCES academic_discussions(id) ON DELETE CASCADE,
  parent_reply_id TEXT,
  author_user_id TEXT NOT NULL,
  author_name TEXT NOT NULL,
  author_role TEXT NOT NULL,
  content TEXT NOT NULL,
  is_anonymous BOOLEAN NOT NULL DEFAULT FALSE,
  is_verified_answer BOOLEAN NOT NULL DEFAULT FALSE,
  verified_by_user_id TEXT,
  verified_by_name TEXT,
  attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_hidden BOOLEAN NOT NULL DEFAULT FALSE,
  is_reported BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS lc_replies_discussion_idx ON academic_discussion_replies(discussion_id);

CREATE TABLE IF NOT EXISTS academic_discussion_reactions (
  id TEXT PRIMARY KEY,
  discussion_id TEXT REFERENCES academic_discussions(id) ON DELETE CASCADE,
  reply_id TEXT REFERENCES academic_discussion_replies(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  reaction_type TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS lc_discussion_reactions_disc_idx ON academic_discussion_reactions(discussion_id);

CREATE TABLE IF NOT EXISTS academic_discussion_poll_votes (
  id TEXT PRIMARY KEY,
  discussion_id TEXT NOT NULL REFERENCES academic_discussions(id) ON DELETE CASCADE,
  option_id TEXT NOT NULL,
  user_id TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (discussion_id, user_id)
);

CREATE TABLE IF NOT EXISTS learning_assessments (
  id TEXT PRIMARY KEY,
  course_id TEXT NOT NULL REFERENCES learning_courses(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  assessment_type TEXT NOT NULL DEFAULT 'CAT',
  delivery_mode TEXT NOT NULL DEFAULT 'ONLINE',
  duration_minutes INTEGER NOT NULL DEFAULT 60,
  total_marks INTEGER NOT NULL DEFAULT 30,
  pass_marks INTEGER NOT NULL DEFAULT 15,
  randomize_questions BOOLEAN NOT NULL DEFAULT TRUE,
  randomize_options BOOLEAN NOT NULL DEFAULT TRUE,
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  venue_name TEXT,
  invigilator_names TEXT,
  status TEXT NOT NULL DEFAULT 'DRAFT',
  require_human_approval BOOLEAN NOT NULL DEFAULT TRUE,
  moderated_by_user_id TEXT,
  moderated_by_name TEXT,
  moderated_at TIMESTAMPTZ,
  created_by_user_id TEXT NOT NULL,
  created_by_name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS lc_assessments_course_idx ON learning_assessments(course_id);

CREATE TABLE IF NOT EXISTS learning_assessment_questions (
  id TEXT PRIMARY KEY,
  assessment_id TEXT NOT NULL REFERENCES learning_assessments(id) ON DELETE CASCADE,
  question_type TEXT NOT NULL DEFAULT 'MCQ',
  prompt TEXT NOT NULL,
  options JSONB NOT NULL DEFAULT '[]'::jsonb,
  correct_answer TEXT,
  media_url TEXT,
  marks INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS lc_questions_assessment_idx ON learning_assessment_questions(assessment_id);

CREATE TABLE IF NOT EXISTS learning_assessment_attempts (
  id TEXT PRIMARY KEY,
  assessment_id TEXT NOT NULL REFERENCES learning_assessments(id) ON DELETE CASCADE,
  student_user_id TEXT NOT NULL,
  student_name TEXT NOT NULL,
  student_reg_no TEXT NOT NULL DEFAULT '',
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  submitted_at TIMESTAMPTZ,
  auto_submitted BOOLEAN NOT NULL DEFAULT FALSE,
  last_heartbeat_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  recovery_count INTEGER NOT NULL DEFAULT 0,
  activity_logs JSONB NOT NULL DEFAULT '[]'::jsonb,
  objective_score INTEGER,
  manual_score INTEGER,
  total_score INTEGER,
  status TEXT NOT NULL DEFAULT 'IN_PROGRESS',
  marked_by_user_id TEXT,
  approved_by_user_id TEXT,
  appeal_status TEXT NOT NULL DEFAULT 'NONE',
  appeal_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS lc_attempts_assessment_idx ON learning_assessment_attempts(assessment_id);
CREATE INDEX IF NOT EXISTS lc_attempts_student_idx ON learning_assessment_attempts(student_user_id);

CREATE TABLE IF NOT EXISTS learning_assessment_answers (
  id TEXT PRIMARY KEY,
  attempt_id TEXT NOT NULL REFERENCES learning_assessment_attempts(id) ON DELETE CASCADE,
  question_id TEXT NOT NULL REFERENCES learning_assessment_questions(id) ON DELETE CASCADE,
  response_text TEXT,
  selected_option TEXT,
  marks_awarded INTEGER,
  lecturer_feedback TEXT,
  ai_suggested_marks INTEGER,
  ai_draft_feedback TEXT,
  human_reviewed BOOLEAN NOT NULL DEFAULT FALSE
);
CREATE INDEX IF NOT EXISTS lc_answers_attempt_idx ON learning_assessment_answers(attempt_id);

CREATE TABLE IF NOT EXISTS physical_exam_venues (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  campus_id TEXT NOT NULL DEFAULT 'cmp-nairobi',
  capacity INTEGER NOT NULL DEFAULT 60,
  invigilator_user_id TEXT,
  invigilator_name TEXT,
  paper_tracking_code TEXT,
  booklet_count_issued INTEGER NOT NULL DEFAULT 0,
  booklet_count_returned INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS physical_exam_seating (
  id TEXT PRIMARY KEY,
  assessment_id TEXT NOT NULL REFERENCES learning_assessments(id) ON DELETE CASCADE,
  venue_id TEXT NOT NULL REFERENCES physical_exam_venues(id) ON DELETE CASCADE,
  student_user_id TEXT NOT NULL,
  student_name TEXT NOT NULL,
  student_reg_no TEXT NOT NULL DEFAULT '',
  seat_number TEXT NOT NULL,
  attendance_status TEXT NOT NULL DEFAULT 'REGISTERED',
  booklet_serial TEXT,
  special_arrangement_note TEXT,
  incident_note TEXT
);
CREATE INDEX IF NOT EXISTS lc_seating_assessment_idx ON physical_exam_seating(assessment_id);

CREATE TABLE IF NOT EXISTS lc_chat_conversations (
  id TEXT PRIMARY KEY,
  type TEXT NOT NULL DEFAULT 'DIRECT',
  title TEXT,
  course_id TEXT REFERENCES learning_courses(id) ON DELETE SET NULL,
  department_id TEXT,
  campus_id TEXT,
  retention_days INTEGER NOT NULL DEFAULT 365,
  is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  created_by_user_id TEXT NOT NULL,
  last_message_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS lc_chat_conversations_last_msg_idx ON lc_chat_conversations(last_message_at);

CREATE TABLE IF NOT EXISTS lc_chat_conversation_members (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES lc_chat_conversations(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  user_name TEXT NOT NULL,
  user_role TEXT NOT NULL,
  member_role TEXT NOT NULL DEFAULT 'MEMBER',
  is_muted BOOLEAN NOT NULL DEFAULT FALSE,
  is_blocked BOOLEAN NOT NULL DEFAULT FALSE,
  is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  last_read_at TIMESTAMPTZ,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (conversation_id, user_id)
);
CREATE INDEX IF NOT EXISTS lc_chat_member_user_idx ON lc_chat_conversation_members(user_id);

CREATE TABLE IF NOT EXISTS lc_chat_messages (
  id TEXT PRIMARY KEY,
  conversation_id TEXT NOT NULL REFERENCES lc_chat_conversations(id) ON DELETE CASCADE,
  sender_user_id TEXT NOT NULL,
  sender_name TEXT NOT NULL,
  sender_role TEXT NOT NULL,
  message_type TEXT NOT NULL DEFAULT 'TEXT',
  content TEXT NOT NULL,
  attachments JSONB NOT NULL DEFAULT '[]'::jsonb,
  reply_to_message_id TEXT,
  forwarded_from_id TEXT,
  is_edited BOOLEAN NOT NULL DEFAULT FALSE,
  edited_at TIMESTAMPTZ,
  is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
  deleted_at TIMESTAMPTZ,
  is_reported BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS lc_chat_messages_conv_idx ON lc_chat_messages(conversation_id, created_at);

CREATE TABLE IF NOT EXISTS lc_chat_message_reactions (
  id TEXT PRIMARY KEY,
  message_id TEXT NOT NULL REFERENCES lc_chat_messages(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  reaction TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (message_id, user_id, reaction)
);

CREATE TABLE IF NOT EXISTS institutional_alerts (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  severity TEXT NOT NULL DEFAULT 'NORMAL',
  category TEXT NOT NULL DEFAULT 'ACADEMIC',
  target_scope TEXT NOT NULL DEFAULT 'ALL',
  target_value TEXT,
  campus_id TEXT,
  is_emergency BOOLEAN NOT NULL DEFAULT FALSE,
  requires_acknowledgement BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'DRAFT',
  published_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ,
  created_by_user_id TEXT NOT NULL,
  created_by_name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS lc_alerts_status_severity_idx ON institutional_alerts(status, severity);

CREATE TABLE IF NOT EXISTS institutional_alert_acknowledgements (
  id TEXT PRIMARY KEY,
  alert_id TEXT NOT NULL REFERENCES institutional_alerts(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  user_name TEXT NOT NULL,
  user_role TEXT NOT NULL,
  acknowledged_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (alert_id, user_id)
);

CREATE TABLE IF NOT EXISTS learning_communication_audit_logs (
  id TEXT PRIMARY KEY,
  actor_user_id TEXT NOT NULL,
  actor_name TEXT NOT NULL,
  actor_role TEXT NOT NULL,
  module TEXT NOT NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS lc_audit_module_idx ON learning_communication_audit_logs(module, created_at);
