-- MEHANA OS 2027
-- Migration 004: Row Level Security (RLS) Policies & Private Storage Buckets

-- =============================================================================
-- 1. Enable & Force RLS on EVERY table + revoke anon privileges
-- =============================================================================
DO $$
DECLARE
  tbl TEXT;
  all_tables TEXT[] := ARRAY[
    'profiles',
    'user_settings',
    'goals',
    'goal_milestones',
    'goal_progress_logs',
    'projects',
    'tasks',
    'learning_logs',
    'tags',
    'learning_log_tags',
    'time_entries',
    'daily_reviews',
    'weekly_reviews',
    'habits',
    'habit_logs',
    'ai_reports',
    'ai_usage_logs'
  ];
BEGIN
  FOREACH tbl IN ARRAY all_tables LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon;', tbl);
  END LOOP;
END $$;

-- Defense-in-depth table-level privilege restrictions for append-only / server-managed tables
REVOKE UPDATE, DELETE ON public.goal_progress_logs FROM authenticated;
REVOKE INSERT, UPDATE ON public.ai_reports FROM authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.ai_usage_logs FROM authenticated;

REVOKE ALL ON public.task_time_summary FROM anon;
GRANT SELECT ON public.task_time_summary TO authenticated;

-- =============================================================================
-- 2. Profiles & User Settings
-- =============================================================================
CREATE POLICY profiles_select_own ON public.profiles
  FOR SELECT TO authenticated USING (auth.uid() = id);
CREATE POLICY profiles_insert_own ON public.profiles
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = id);
CREATE POLICY profiles_update_own ON public.profiles
  FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

CREATE POLICY user_settings_select_own ON public.user_settings
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY user_settings_insert_own ON public.user_settings
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY user_settings_update_own ON public.user_settings
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- =============================================================================
-- 3. Full CRUD Owner Policies (mutable user-owned tables)
-- =============================================================================
CREATE POLICY goals_select_own ON public.goals FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY goals_insert_own ON public.goals FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY goals_update_own ON public.goals FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY goals_delete_own ON public.goals FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE POLICY goal_milestones_select_own ON public.goal_milestones FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY goal_milestones_insert_own ON public.goal_milestones FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY goal_milestones_update_own ON public.goal_milestones FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY goal_milestones_delete_own ON public.goal_milestones FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE POLICY projects_select_own ON public.projects FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY projects_insert_own ON public.projects FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY projects_update_own ON public.projects FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY projects_delete_own ON public.projects FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE POLICY tasks_select_own ON public.tasks FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY tasks_insert_own ON public.tasks FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY tasks_update_own ON public.tasks FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY tasks_delete_own ON public.tasks FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE POLICY learning_logs_select_own ON public.learning_logs FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY learning_logs_insert_own ON public.learning_logs FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY learning_logs_update_own ON public.learning_logs FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY learning_logs_delete_own ON public.learning_logs FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE POLICY tags_select_own ON public.tags FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY tags_insert_own ON public.tags FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY tags_update_own ON public.tags FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY tags_delete_own ON public.tags FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE POLICY learning_log_tags_select_own ON public.learning_log_tags FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY learning_log_tags_insert_own ON public.learning_log_tags FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY learning_log_tags_delete_own ON public.learning_log_tags FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE POLICY time_entries_select_own ON public.time_entries FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY time_entries_insert_own ON public.time_entries FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY time_entries_update_own ON public.time_entries FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY time_entries_delete_own ON public.time_entries FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE POLICY daily_reviews_select_own ON public.daily_reviews FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY daily_reviews_insert_own ON public.daily_reviews FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY daily_reviews_update_own ON public.daily_reviews FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY daily_reviews_delete_own ON public.daily_reviews FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE POLICY weekly_reviews_select_own ON public.weekly_reviews FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY weekly_reviews_insert_own ON public.weekly_reviews FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY weekly_reviews_update_own ON public.weekly_reviews FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY weekly_reviews_delete_own ON public.weekly_reviews FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE POLICY habits_select_own ON public.habits FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY habits_insert_own ON public.habits FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY habits_update_own ON public.habits FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY habits_delete_own ON public.habits FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE POLICY habit_logs_select_own ON public.habit_logs FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY habit_logs_insert_own ON public.habit_logs FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY habit_logs_update_own ON public.habit_logs FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY habit_logs_delete_own ON public.habit_logs FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- =============================================================================
-- 4. Append-Only & Server-Managed Tables
-- =============================================================================
-- Goal progress history: users can SELECT and INSERT only (no UPDATE/DELETE)
CREATE POLICY goal_progress_logs_select_own ON public.goal_progress_logs
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY goal_progress_logs_insert_own ON public.goal_progress_logs
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

-- AI reports: server/Edge Function creates & finalizes; users can SELECT or DELETE their own
CREATE POLICY ai_reports_select_own ON public.ai_reports
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY ai_reports_delete_own ON public.ai_reports
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

-- AI usage logs: server/Edge Function writes; users can only inspect their own usage
CREATE POLICY ai_usage_logs_select_own ON public.ai_usage_logs
  FOR SELECT TO authenticated USING (auth.uid() = user_id);

-- =============================================================================
-- 5. Private Storage Buckets & Ownership Policies
-- =============================================================================
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  (
    'user-attachments',
    'user-attachments',
    false,
    10485760,
    ARRAY['image/png', 'image/jpeg', 'image/webp', 'application/pdf', 'text/markdown']
  ),
  (
    'user-backups',
    'user-backups',
    false,
    26214400,
    ARRAY['application/json']
  )
ON CONFLICT (id) DO NOTHING;

CREATE POLICY storage_attachments_select_own ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'user-attachments' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY storage_attachments_insert_own ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'user-attachments' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY storage_attachments_delete_own ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'user-attachments' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY storage_backups_select_own ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'user-backups' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY storage_backups_insert_own ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'user-backups' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY storage_backups_delete_own ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'user-backups' AND (storage.foldername(name))[1] = auth.uid()::text);
