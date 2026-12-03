BEGIN;
CREATE TABLE IF NOT EXISTS workflow_definitions (
  id SERIAL PRIMARY KEY, code TEXT NOT NULL UNIQUE, name TEXT NOT NULL, description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'DRAFT', version INTEGER NOT NULL DEFAULT 1,
  campus_id TEXT, department_id TEXT, stages JSONB NOT NULL DEFAULT '[]'::jsonb,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb, created_by TEXT NOT NULL, updated_by TEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(), updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS workflow_instances (
  id SERIAL PRIMARY KEY, public_id TEXT NOT NULL UNIQUE, definition_id INTEGER NOT NULL REFERENCES workflow_definitions(id),
  definition_version INTEGER NOT NULL, subject TEXT NOT NULL, description TEXT NOT NULL DEFAULT '', category TEXT NOT NULL,
  entity_type TEXT NOT NULL, entity_id TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'PENDING',
  current_stage_index INTEGER NOT NULL DEFAULT 0, initiated_by TEXT NOT NULL, initiated_by_name TEXT NOT NULL,
  campus_id TEXT, department_id TEXT, data JSONB NOT NULL DEFAULT '{}'::jsonb,
  watcher_user_ids JSONB NOT NULL DEFAULT '[]'::jsonb, due_at TIMESTAMP, completed_at TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(), updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS workflow_tasks (
  id SERIAL PRIMARY KEY, public_id TEXT NOT NULL UNIQUE, instance_id INTEGER NOT NULL REFERENCES workflow_instances(id) ON DELETE CASCADE,
  stage_key TEXT NOT NULL, stage_title TEXT NOT NULL, required_permission TEXT NOT NULL,
  assigned_user_ids JSONB NOT NULL DEFAULT '[]'::jsonb, assigned_role TEXT, status TEXT NOT NULL DEFAULT 'OPEN',
  approval_mode TEXT NOT NULL DEFAULT 'ANY', quorum INTEGER, due_at TIMESTAMP, completed_at TIMESTAMP,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(), updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS workflow_actions (
  id SERIAL PRIMARY KEY, instance_id INTEGER NOT NULL REFERENCES workflow_instances(id) ON DELETE CASCADE,
  task_id INTEGER REFERENCES workflow_tasks(id) ON DELETE SET NULL, actor_id TEXT NOT NULL, actor_name TEXT NOT NULL,
  actor_role TEXT NOT NULL, action TEXT NOT NULL, comment TEXT NOT NULL DEFAULT '', from_status TEXT, to_status TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb, created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS workflow_delegations (
  id SERIAL PRIMARY KEY, delegator_user_id TEXT NOT NULL, delegate_user_id TEXT NOT NULL,
  permissions JSONB NOT NULL DEFAULT '[]'::jsonb, starts_at TIMESTAMP NOT NULL, ends_at TIMESTAMP NOT NULL,
  reason TEXT NOT NULL, revoked_at TIMESTAMP, created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS workflow_audit_logs (
  id SERIAL PRIMARY KEY, instance_id INTEGER REFERENCES workflow_instances(id) ON DELETE SET NULL,
  task_id INTEGER REFERENCES workflow_tasks(id) ON DELETE SET NULL, actor_id TEXT NOT NULL,
  event_type TEXT NOT NULL, detail TEXT NOT NULL, ip_address TEXT NOT NULL DEFAULT '', user_agent TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS workflow_instances_status_created_idx ON workflow_instances(status, created_at DESC);
CREATE INDEX IF NOT EXISTS workflow_instances_initiator_idx ON workflow_instances(initiated_by, created_at DESC);
CREATE INDEX IF NOT EXISTS workflow_instances_scope_idx ON workflow_instances(campus_id, department_id, category);
CREATE INDEX IF NOT EXISTS workflow_tasks_instance_idx ON workflow_tasks(instance_id, created_at);
CREATE INDEX IF NOT EXISTS workflow_tasks_status_due_idx ON workflow_tasks(status, due_at);
CREATE INDEX IF NOT EXISTS workflow_actions_instance_idx ON workflow_actions(instance_id, created_at DESC);
CREATE INDEX IF NOT EXISTS workflow_delegations_active_idx ON workflow_delegations(delegator_user_id, starts_at, ends_at) WHERE revoked_at IS NULL;
CREATE INDEX IF NOT EXISTS workflow_audit_instance_idx ON workflow_audit_logs(instance_id, created_at DESC);
COMMIT;
