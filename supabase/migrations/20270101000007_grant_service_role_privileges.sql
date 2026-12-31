-- MEHANA OS 2027
-- Migration 007: Explicit GRANTs for service_role
-- Resolves PostgreSQL error 42501 (permission denied for table ai_reports)
-- when Edge Functions (e.g., ai-coach) access public tables via SUPABASE_SERVICE_ROLE_KEY.
-- Note: service_role bypasses RLS by design, but still requires table/schema GRANTs
-- when default privileges are not present on the project.

GRANT USAGE ON SCHEMA public TO service_role;

GRANT SELECT ON
  public.user_settings,
  public.goals,
  public.tasks,
  public.learning_logs,
  public.habits,
  public.habit_logs,
  public.time_entries
TO service_role;

GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.ai_reports,
  public.ai_usage_logs
TO service_role;
