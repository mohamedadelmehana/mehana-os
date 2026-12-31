-- MEHANA OS 2027
-- Migration 002: Core Relational Tables, Composite FKs, Constraints, Indexes, and Views

-- 1. Profiles (identity data only)
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL DEFAULT 'Operator' CHECK (char_length(display_name) BETWEEN 1 AND 80),
  avatar_path TEXT,
  year_focus INT NOT NULL DEFAULT 2027 CHECK (year_focus BETWEEN 2025 AND 2100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. User settings (application preferences & AI guardrails)
CREATE TABLE public.user_settings (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  timezone TEXT NOT NULL DEFAULT 'Africa/Cairo' CHECK (char_length(timezone) BETWEEN 1 AND 64),
  week_starts_on public.week_start_day NOT NULL DEFAULT 'saturday',
  dashboard_layout JSONB NOT NULL DEFAULT '{}'::jsonb,
  ai_enabled BOOLEAN NOT NULL DEFAULT true,
  ai_daily_request_limit INT NOT NULL DEFAULT 20 CHECK (ai_daily_request_limit BETWEEN 0 AND 100),
  ai_monthly_cost_cap_usd NUMERIC(8,2) NOT NULL DEFAULT 10.00 CHECK (ai_monthly_cost_cap_usd >= 0),
  exclude_notes_from_ai BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Goals (supports yearly -> quarterly -> monthly -> weekly hierarchy)
CREATE TABLE public.goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  parent_goal_id UUID,
  title TEXT NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 160),
  description TEXT,
  category public.goal_category NOT NULL,
  horizon public.goal_horizon NOT NULL,
  priority public.priority_level NOT NULL DEFAULT 'medium',
  status public.goal_status NOT NULL DEFAULT 'planned',
  target_value NUMERIC(14,2) CHECK (target_value IS NULL OR target_value > 0),
  target_unit TEXT CHECK (target_unit IS NULL OR char_length(target_unit) <= 40),
  current_value NUMERIC(14,2) NOT NULL DEFAULT 0 CHECK (current_value >= 0),
  start_date DATE NOT NULL,
  deadline DATE NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT goals_deadline_gte_start CHECK (deadline >= start_date),
  CONSTRAINT goals_no_self_parent CHECK (parent_goal_id IS NULL OR parent_goal_id <> id),
  CONSTRAINT goals_id_user_unique UNIQUE (id, user_id),
  CONSTRAINT goals_parent_owner_fk FOREIGN KEY (parent_goal_id, user_id)
    REFERENCES public.goals(id, user_id) ON DELETE SET NULL (parent_goal_id)
);

-- 4. Goal Milestones
CREATE TABLE public.goal_milestones (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  goal_id UUID NOT NULL,
  title TEXT NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 160),
  target_value NUMERIC(14,2) CHECK (target_value IS NULL OR target_value > 0),
  due_date DATE,
  is_completed BOOLEAN NOT NULL DEFAULT false,
  completed_at TIMESTAMPTZ,
  sort_order INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT milestones_completed_at_sync CHECK (
    (is_completed AND completed_at IS NOT NULL) OR
    (NOT is_completed AND completed_at IS NULL)
  ),
  CONSTRAINT milestones_goal_owner_fk FOREIGN KEY (goal_id, user_id)
    REFERENCES public.goals(id, user_id) ON DELETE CASCADE
);

-- 5. Goal Progress Logs (append-only historical ledger)
CREATE TABLE public.goal_progress_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  goal_id UUID NOT NULL,
  recorded_value NUMERIC(14,2) NOT NULL CHECK (recorded_value >= 0),
  delta NUMERIC(14,2) NOT NULL DEFAULT 0,
  note TEXT,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT goal_progress_goal_owner_fk FOREIGN KEY (goal_id, user_id)
    REFERENCES public.goals(id, user_id) ON DELETE CASCADE
);

-- 6. Projects
CREATE TABLE public.projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  goal_id UUID,
  name TEXT NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 120),
  description TEXT,
  category public.goal_category NOT NULL,
  status public.project_status NOT NULL DEFAULT 'active',
  target_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT projects_id_user_unique UNIQUE (id, user_id),
  CONSTRAINT projects_goal_owner_fk FOREIGN KEY (goal_id, user_id)
    REFERENCES public.goals(id, user_id) ON DELETE SET NULL (goal_id)
);

-- 7. Tasks (daily execution; actual time derived from time_entries)
CREATE TABLE public.tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  goal_id UUID,
  project_id UUID,
  title TEXT NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 200),
  description TEXT,
  category public.goal_category NOT NULL,
  priority public.priority_level NOT NULL DEFAULT 'medium',
  status public.task_status NOT NULL DEFAULT 'planned',
  sort_order INT NOT NULL DEFAULT 0,
  due_date DATE,
  scheduled_start TIMESTAMPTZ,
  scheduled_end TIMESTAMPTZ,
  estimated_minutes INT CHECK (estimated_minutes IS NULL OR estimated_minutes >= 0),
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT tasks_schedule_valid CHECK (
    scheduled_end IS NULL OR (scheduled_start IS NOT NULL AND scheduled_end > scheduled_start)
  ),
  CONSTRAINT tasks_completed_at_sync CHECK (
    (status = 'completed' AND completed_at IS NOT NULL) OR
    (status <> 'completed' AND completed_at IS NULL)
  ),
  CONSTRAINT tasks_id_user_unique UNIQUE (id, user_id),
  CONSTRAINT tasks_goal_owner_fk FOREIGN KEY (goal_id, user_id)
    REFERENCES public.goals(id, user_id) ON DELETE SET NULL (goal_id),
  CONSTRAINT tasks_project_owner_fk FOREIGN KEY (project_id, user_id)
    REFERENCES public.projects(id, user_id) ON DELETE SET NULL (project_id)
);

-- 8. Learning Logs
CREATE TABLE public.learning_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  goal_id UUID,
  project_id UUID,
  entry_date DATE NOT NULL,
  title TEXT NOT NULL CHECK (char_length(trim(title)) BETWEEN 1 AND 180),
  what_learned TEXT NOT NULL CHECK (char_length(trim(what_learned)) >= 1),
  technologies TEXT[] NOT NULL DEFAULT '{}'::text[],
  skills_acquired TEXT[] NOT NULL DEFAULT '{}'::text[],
  problems_solved TEXT,
  resources JSONB NOT NULL DEFAULT '[]'::jsonb,
  duration_minutes INT NOT NULL DEFAULT 0 CHECK (duration_minutes >= 0),
  reflection TEXT,
  attachment_path TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT learning_logs_id_user_unique UNIQUE (id, user_id),
  CONSTRAINT learning_logs_resources_array CHECK (jsonb_typeof(resources) = 'array'),
  CONSTRAINT learning_logs_goal_owner_fk FOREIGN KEY (goal_id, user_id)
    REFERENCES public.goals(id, user_id) ON DELETE SET NULL (goal_id),
  CONSTRAINT learning_logs_project_owner_fk FOREIGN KEY (project_id, user_id)
    REFERENCES public.projects(id, user_id) ON DELETE SET NULL (project_id)
);

-- 9. Tags & Learning Log Tag Join Table
CREATE TABLE public.tags (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 40),
  color TEXT NOT NULL DEFAULT '#3B82F6' CHECK (color ~ '^#[0-9A-Fa-f]{6}$'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT tags_id_user_unique UNIQUE (id, user_id)
);

CREATE UNIQUE INDEX idx_tags_user_lower_name ON public.tags (user_id, lower(name));

CREATE TABLE public.learning_log_tags (
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  learning_log_id UUID NOT NULL,
  tag_id UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (learning_log_id, tag_id),
  CONSTRAINT llt_log_owner_fk FOREIGN KEY (learning_log_id, user_id)
    REFERENCES public.learning_logs(id, user_id) ON DELETE CASCADE,
  CONSTRAINT llt_tag_owner_fk FOREIGN KEY (tag_id, user_id)
    REFERENCES public.tags(id, user_id) ON DELETE CASCADE
);

-- 10. Time Entries (single source of truth for tracked execution time)
CREATE TABLE public.time_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  task_id UUID,
  project_id UUID,
  learning_log_id UUID,
  category public.goal_category NOT NULL,
  started_at TIMESTAMPTZ NOT NULL,
  ended_at TIMESTAMPTZ,
  duration_minutes INT CHECK (duration_minutes IS NULL OR duration_minutes >= 0),
  entry_date DATE NOT NULL,
  source public.time_entry_source NOT NULL DEFAULT 'manual',
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT time_entries_end_after_start CHECK (ended_at IS NULL OR ended_at > started_at),
  CONSTRAINT time_entries_task_owner_fk FOREIGN KEY (task_id, user_id)
    REFERENCES public.tasks(id, user_id) ON DELETE SET NULL (task_id),
  CONSTRAINT time_entries_project_owner_fk FOREIGN KEY (project_id, user_id)
    REFERENCES public.projects(id, user_id) ON DELETE SET NULL (project_id),
  CONSTRAINT time_entries_learning_owner_fk FOREIGN KEY (learning_log_id, user_id)
    REFERENCES public.learning_logs(id, user_id) ON DELETE SET NULL (learning_log_id)
);

-- Allow at most one running timer per user
CREATE UNIQUE INDEX idx_time_entries_one_active_timer
  ON public.time_entries (user_id)
  WHERE ended_at IS NULL;

-- 11. Daily Reviews (unique per user & date)
CREATE TABLE public.daily_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  review_date DATE NOT NULL,
  top_priorities JSONB NOT NULL DEFAULT '[]'::jsonb,
  wins TEXT,
  blockers TEXT,
  lessons_learned TEXT,
  tomorrow_focus TEXT,
  energy_level SMALLINT CHECK (energy_level IS NULL OR energy_level BETWEEN 1 AND 5),
  focus_rating SMALLINT CHECK (focus_rating IS NULL OR focus_rating BETWEEN 1 AND 5),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT daily_reviews_user_date_unique UNIQUE (user_id, review_date),
  CONSTRAINT daily_reviews_priorities_array CHECK (jsonb_typeof(top_priorities) = 'array')
);

-- 12. Weekly Reviews (unique per user & week start)
CREATE TABLE public.weekly_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  week_start_date DATE NOT NULL,
  week_end_date DATE NOT NULL,
  key_wins TEXT,
  missed_commitments TEXT,
  root_causes TEXT,
  next_week_priorities JSONB NOT NULL DEFAULT '[]'::jsonb,
  satisfaction_score SMALLINT CHECK (satisfaction_score IS NULL OR satisfaction_score BETWEEN 1 AND 5),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT weekly_reviews_user_week_unique UNIQUE (user_id, week_start_date),
  CONSTRAINT weekly_reviews_span_7_days CHECK (week_end_date = week_start_date + 6),
  CONSTRAINT weekly_reviews_priorities_array CHECK (jsonb_typeof(next_week_priorities) = 'array')
);

-- 13. Habits
CREATE TABLE public.habits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  goal_id UUID,
  name TEXT NOT NULL CHECK (char_length(trim(name)) BETWEEN 1 AND 120),
  description TEXT,
  category public.goal_category NOT NULL,
  schedule_type public.habit_schedule_type NOT NULL,
  schedule_days SMALLINT[],
  target_per_week SMALLINT,
  start_date DATE NOT NULL,
  archived_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT habits_id_user_unique UNIQUE (id, user_id),
  CONSTRAINT habits_goal_owner_fk FOREIGN KEY (goal_id, user_id)
    REFERENCES public.goals(id, user_id) ON DELETE SET NULL (goal_id),
  CONSTRAINT habits_schedule_valid CHECK (
    (schedule_type = 'daily' AND schedule_days IS NULL AND target_per_week IS NULL) OR
    (
      schedule_type = 'weekdays' AND
      schedule_days IS NOT NULL AND
      array_length(schedule_days, 1) >= 1 AND
      schedule_days <@ ARRAY[0,1,2,3,4,5,6]::smallint[] AND
      target_per_week IS NULL
    ) OR
    (
      schedule_type = 'weekly_count' AND
      schedule_days IS NULL AND
      target_per_week IS NOT NULL AND
      target_per_week BETWEEN 1 AND 7
    )
  )
);

-- 14. Habit Logs (strictly one completion record per habit per date)
CREATE TABLE public.habit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL DEFAULT auth.uid() REFERENCES auth.users(id) ON DELETE CASCADE,
  habit_id UUID NOT NULL,
  log_date DATE NOT NULL,
  completed BOOLEAN NOT NULL DEFAULT true,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT habit_logs_habit_date_unique UNIQUE (habit_id, log_date),
  CONSTRAINT habit_logs_habit_owner_fk FOREIGN KEY (habit_id, user_id)
    REFERENCES public.habits(id, user_id) ON DELETE CASCADE
);

-- 15. AI Reports (immutable historical analysis snapshots)
CREATE TABLE public.ai_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  report_type public.ai_report_type NOT NULL,
  status public.ai_report_status NOT NULL DEFAULT 'pending',
  period_start DATE NOT NULL,
  period_end DATE NOT NULL,
  model_id TEXT NOT NULL,
  schema_version TEXT NOT NULL DEFAULT '1.0',
  input_snapshot JSONB NOT NULL,
  structured_output JSONB,
  evidence_refs JSONB NOT NULL DEFAULT '[]'::jsonb,
  prompt_tokens INT CHECK (prompt_tokens IS NULL OR prompt_tokens >= 0),
  completion_tokens INT CHECK (completion_tokens IS NULL OR completion_tokens >= 0),
  total_tokens INT CHECK (total_tokens IS NULL OR total_tokens >= 0),
  estimated_cost_usd NUMERIC(10,6) CHECK (estimated_cost_usd IS NULL OR estimated_cost_usd >= 0),
  error_code TEXT,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  completed_at TIMESTAMPTZ,
  CONSTRAINT ai_reports_period_valid CHECK (period_end >= period_start),
  CONSTRAINT ai_reports_evidence_array CHECK (jsonb_typeof(evidence_refs) = 'array')
);

-- 16. AI Usage Logs (append-only metering & rate-limit ledger)
CREATE TABLE public.ai_usage_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  report_id UUID REFERENCES public.ai_reports(id) ON DELETE SET NULL,
  endpoint TEXT NOT NULL DEFAULT 'ai-coach',
  report_type public.ai_report_type NOT NULL,
  model_id TEXT NOT NULL,
  status public.ai_usage_status NOT NULL,
  input_tokens INT NOT NULL DEFAULT 0 CHECK (input_tokens >= 0),
  output_tokens INT NOT NULL DEFAULT 0 CHECK (output_tokens >= 0),
  estimated_cost_usd NUMERIC(10,6) NOT NULL DEFAULT 0 CHECK (estimated_cost_usd >= 0),
  latency_ms INT CHECK (latency_ms IS NULL OR latency_ms >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Performance Indexes
CREATE INDEX idx_goals_user_horizon_status ON public.goals (user_id, horizon, status);
CREATE INDEX idx_goals_user_category ON public.goals (user_id, category);
CREATE INDEX idx_goals_user_deadline ON public.goals (user_id, deadline);

CREATE INDEX idx_goal_milestones_goal ON public.goal_milestones (goal_id, sort_order);
CREATE INDEX idx_goal_progress_goal_recorded ON public.goal_progress_logs (goal_id, recorded_at DESC);

CREATE INDEX idx_projects_user_status ON public.projects (user_id, status);

CREATE INDEX idx_tasks_user_status_due ON public.tasks (user_id, status, due_date);
CREATE INDEX idx_tasks_user_scheduled ON public.tasks (user_id, scheduled_start);
CREATE INDEX idx_tasks_user_goal ON public.tasks (user_id, goal_id);
CREATE INDEX idx_tasks_user_project ON public.tasks (user_id, project_id);

CREATE INDEX idx_learning_user_date ON public.learning_logs (user_id, entry_date DESC);
CREATE INDEX idx_learning_technologies_gin ON public.learning_logs USING GIN (technologies);
CREATE INDEX idx_learning_skills_gin ON public.learning_logs USING GIN (skills_acquired);

CREATE INDEX idx_time_entries_user_date ON public.time_entries (user_id, entry_date);
CREATE INDEX idx_time_entries_user_category_date ON public.time_entries (user_id, category, entry_date);
CREATE INDEX idx_time_entries_task ON public.time_entries (task_id) WHERE task_id IS NOT NULL;

CREATE INDEX idx_habits_user_active ON public.habits (user_id, archived_at);
CREATE INDEX idx_habit_logs_user_date ON public.habit_logs (user_id, log_date);

CREATE INDEX idx_ai_reports_user_type_created ON public.ai_reports (user_id, report_type, created_at DESC);
CREATE INDEX idx_ai_usage_user_created ON public.ai_usage_logs (user_id, created_at DESC);

-- Derived view: actual minutes per task (respects caller RLS via security_invoker)
CREATE OR REPLACE VIEW public.task_time_summary
WITH (security_invoker = true) AS
SELECT
  t.id AS task_id,
  t.user_id,
  t.estimated_minutes,
  COALESCE(SUM(te.duration_minutes), 0)::int AS actual_minutes,
  COUNT(te.id)::int AS entry_count
FROM public.tasks t
LEFT JOIN public.time_entries te
  ON te.task_id = t.id
 AND te.user_id = t.user_id
GROUP BY t.id, t.user_id, t.estimated_minutes;
