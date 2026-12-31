-- MEHANA OS 2027
-- Migration 005: Explicit Least-Privilege GRANTs for authenticated Role
-- Resolves PostgREST HTTP 403 / PostgreSQL error 42501 (permission denied for table).
-- Does NOT grant any privileges to anon.
-- Does NOT disable, remove, or weaken any RLS policy or trigger.

-- Schema usage for PostgREST JWT-authenticated requests
GRANT USAGE ON SCHEMA public TO authenticated;

-- Identity & preferences (no DELETE; cascaded from auth.users)
GRANT SELECT, INSERT, UPDATE ON
  public.profiles,
  public.user_settings
TO authenticated;

-- Mutable user-owned domain tables (full CRUD filtered by RLS auth.uid() = user_id)
GRANT SELECT, INSERT, UPDATE, DELETE ON
  public.goals,
  public.goal_milestones,
  public.projects,
  public.tasks,
  public.learning_logs,
  public.tags,
  public.time_entries,
  public.daily_reviews,
  public.weekly_reviews,
  public.habits,
  public.habit_logs
TO authenticated;

-- Join table (no UPDATE; replace associations via DELETE + INSERT)
GRANT SELECT, INSERT, DELETE ON
  public.learning_log_tags
TO authenticated;

-- Append-only progress ledger (preserve UPDATE/DELETE revocation)
GRANT SELECT, INSERT ON public.goal_progress_logs TO authenticated;
REVOKE UPDATE, DELETE ON public.goal_progress_logs FROM authenticated;

-- Server-managed AI reports (Edge Function creates/updates; user reads/deletes own)
GRANT SELECT, DELETE ON public.ai_reports TO authenticated;
REVOKE INSERT, UPDATE ON public.ai_reports FROM authenticated;

-- Server-managed AI usage ledger (Edge Function writes; user reads own)
GRANT SELECT ON public.ai_usage_logs TO authenticated;
REVOKE INSERT, UPDATE, DELETE ON public.ai_usage_logs FROM authenticated;

-- Derived view (respects caller RLS via security_invoker = true; idempotent)
GRANT SELECT ON public.task_time_summary TO authenticated;
