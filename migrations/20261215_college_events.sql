BEGIN;

CREATE TABLE IF NOT EXISTS college_celebrations (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL,
  date_rule TEXT NOT NULL DEFAULT 'FIXED',
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  start_time TEXT,
  end_time TEXT,
  timezone TEXT NOT NULL DEFAULT 'Africa/Nairobi',
  annual BOOLEAN NOT NULL DEFAULT FALSE,
  priority INTEGER NOT NULL DEFAULT 50,
  status TEXT NOT NULL DEFAULT 'DRAFT',
  visibility TEXT NOT NULL DEFAULT 'PUBLIC',
  show_on_website BOOLEAN NOT NULL DEFAULT TRUE,
  show_on_student_portal BOOLEAN NOT NULL DEFAULT TRUE,
  show_on_staff_portal BOOLEAN NOT NULL DEFAULT TRUE,
  show_on_mobile BOOLEAN NOT NULL DEFAULT TRUE,
  show_welcome BOOLEAN NOT NULL DEFAULT TRUE,
  show_loading_screen BOOLEAN NOT NULL DEFAULT TRUE,
  allow_combined_theme BOOLEAN NOT NULL DEFAULT FALSE,
  audiences JSONB NOT NULL DEFAULT '["ALL"]'::jsonb,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by_uid TEXT,
  approved_by_uid TEXT,
  approved_at TIMESTAMPTZ,
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT college_celebrations_valid_dates
    CHECK (start_date <= end_date),

  CONSTRAINT college_celebrations_valid_priority
    CHECK (priority BETWEEN 0 AND 100),

  CONSTRAINT college_celebrations_valid_status
    CHECK (status IN (
      'DRAFT', 'SCHEDULED', 'ACTIVE',
      'PAUSED', 'COMPLETED', 'CANCELLED'
    )),

  CONSTRAINT college_celebrations_valid_category
    CHECK (category IN (
      'NATIONAL', 'INTERNATIONAL', 'RELIGIOUS',
      'CULTURAL', 'ACADEMIC', 'COLLEGE',
      'PERSONAL', 'SPORTS', 'AWARENESS', 'SEASONAL'
    ))
);

CREATE INDEX IF NOT EXISTS college_celebrations_status_idx
  ON college_celebrations(status);

CREATE INDEX IF NOT EXISTS college_celebrations_category_idx
  ON college_celebrations(category);

CREATE INDEX IF NOT EXISTS college_celebrations_dates_idx
  ON college_celebrations(start_date, end_date);

CREATE INDEX IF NOT EXISTS college_celebrations_priority_idx
  ON college_celebrations(priority DESC);

CREATE TABLE IF NOT EXISTS celebration_themes (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL
    REFERENCES college_celebrations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  theme_type TEXT NOT NULL,
  primary_color TEXT NOT NULL,
  secondary_color TEXT NOT NULL,
  accent_color TEXT NOT NULL,
  background_color TEXT,
  text_color TEXT,
  logo_overlay TEXT,
  logo_animation TEXT,
  favicon_asset TEXT,
  banner_asset TEXT,
  background_asset TEXT,
  loading_animation TEXT,
  welcome_animation TEXT,
  animation_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  snow_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  music_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  reduced_motion_fallback BOOLEAN NOT NULL DEFAULT TRUE,
  configuration JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS celebration_themes_event_idx
  ON celebration_themes(event_id);

CREATE INDEX IF NOT EXISTS celebration_themes_type_idx
  ON celebration_themes(theme_type);

CREATE TABLE IF NOT EXISTS celebration_assets (
  id TEXT PRIMARY KEY,
  event_id TEXT REFERENCES college_celebrations(id) ON DELETE CASCADE,
  theme_id TEXT REFERENCES celebration_themes(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  asset_type TEXT NOT NULL,
  storage_key TEXT NOT NULL UNIQUE,
  mime_type TEXT NOT NULL,
  file_size INTEGER NOT NULL,
  width INTEGER,
  height INTEGER,
  checksum TEXT,
  alt_text TEXT,
  is_approved BOOLEAN NOT NULL DEFAULT FALSE,
  uploaded_by_uid TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT celebration_assets_positive_size
    CHECK (file_size > 0)
);

CREATE INDEX IF NOT EXISTS celebration_assets_event_idx ON celebration_assets(event_id);
CREATE INDEX IF NOT EXISTS celebration_assets_theme_idx ON celebration_assets(theme_id);

CREATE TABLE IF NOT EXISTS welcome_messages (
  id TEXT PRIMARY KEY,
  event_id TEXT REFERENCES college_celebrations(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  language TEXT NOT NULL DEFAULT 'en',
  audience_roles JSONB NOT NULL DEFAULT '["ALL"]'::jsonb,
  greeting_type TEXT NOT NULL DEFAULT 'GENERAL',
  priority INTEGER NOT NULL DEFAULT 50,
  start_date TEXT,
  end_date TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  dismissible BOOLEAN NOT NULL DEFAULT TRUE,
  display_duration_ms INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT welcome_messages_valid_dates
    CHECK (
      start_date IS NULL OR end_date IS NULL
      OR start_date <= end_date
    ),

  CONSTRAINT welcome_messages_valid_duration
    CHECK (display_duration_ms >= 0)
);

CREATE INDEX IF NOT EXISTS welcome_messages_event_idx
  ON welcome_messages(event_id);

CREATE INDEX IF NOT EXISTS welcome_messages_active_idx
  ON welcome_messages(is_active);

CREATE INDEX IF NOT EXISTS welcome_messages_type_idx
  ON welcome_messages(greeting_type);

CREATE TABLE IF NOT EXISTS motivation_messages (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  category TEXT NOT NULL,
  audience_roles JSONB NOT NULL DEFAULT '["ALL"]'::jsonb,
  language TEXT NOT NULL DEFAULT 'en',
  attribution TEXT,
  source_url TEXT,
  event_id TEXT REFERENCES college_celebrations(id) ON DELETE SET NULL,
  active_from TEXT,
  active_until TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  display_weight INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),

  CONSTRAINT motivation_messages_valid_dates
    CHECK (
      active_from IS NULL OR active_until IS NULL
      OR active_from <= active_until
    ),

  CONSTRAINT motivation_messages_valid_weight
    CHECK (display_weight > 0)
);

CREATE INDEX IF NOT EXISTS motivation_messages_category_idx
  ON motivation_messages(category);

CREATE INDEX IF NOT EXISTS motivation_messages_active_idx
  ON motivation_messages(is_active);

CREATE TABLE IF NOT EXISTS user_celebration_preferences (
  id TEXT PRIMARY KEY,
  user_uid TEXT NOT NULL UNIQUE,
  show_welcome BOOLEAN NOT NULL DEFAULT TRUE,
  show_celebrations BOOLEAN NOT NULL DEFAULT TRUE,
  show_animations BOOLEAN NOT NULL DEFAULT TRUE,
  show_motivation BOOLEAN NOT NULL DEFAULT TRUE,
  show_birthday_greetings BOOLEAN NOT NULL DEFAULT FALSE,
  reduced_motion BOOLEAN NOT NULL DEFAULT FALSE,
  sound_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  preferred_language TEXT NOT NULL DEFAULT 'en',
  last_welcome_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS celebration_publications (
  id TEXT PRIMARY KEY,
  event_id TEXT NOT NULL
    REFERENCES college_celebrations(id) ON DELETE CASCADE,
  action TEXT NOT NULL,
  previous_status TEXT,
  new_status TEXT,
  actor_uid TEXT,
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS celebration_publications_event_idx
  ON celebration_publications(event_id);

CREATE INDEX IF NOT EXISTS celebration_publications_actor_idx
  ON celebration_publications(actor_uid);

CREATE TABLE IF NOT EXISTS celebration_audit_logs (
  id TEXT PRIMARY KEY,
  actor_uid TEXT,
  event_id TEXT,
  action TEXT NOT NULL,
  resource_type TEXT NOT NULL,
  resource_id TEXT,
  before_state JSONB,
  after_state JSONB,
  ip_address TEXT,
  user_agent TEXT,
  correlation_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS celebration_audit_actor_idx
  ON celebration_audit_logs(actor_uid);

CREATE INDEX IF NOT EXISTS celebration_audit_event_idx
  ON celebration_audit_logs(event_id);

CREATE INDEX IF NOT EXISTS celebration_audit_created_idx
  ON celebration_audit_logs(created_at);

COMMIT;
