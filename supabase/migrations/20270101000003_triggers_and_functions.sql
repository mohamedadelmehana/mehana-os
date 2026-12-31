-- MEHANA OS 2027
-- Migration 003: Automatic Triggers & Integrity Functions

-- 1. Attach updated_at trigger to all mutable tables
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_user_settings_updated_at
  BEFORE UPDATE ON public.user_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_goals_updated_at
  BEFORE UPDATE ON public.goals
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_goal_milestones_updated_at
  BEFORE UPDATE ON public.goal_milestones
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_projects_updated_at
  BEFORE UPDATE ON public.projects
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_tasks_updated_at
  BEFORE UPDATE ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_learning_logs_updated_at
  BEFORE UPDATE ON public.learning_logs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_time_entries_updated_at
  BEFORE UPDATE ON public.time_entries
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_daily_reviews_updated_at
  BEFORE UPDATE ON public.daily_reviews
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_weekly_reviews_updated_at
  BEFORE UPDATE ON public.weekly_reviews
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_habits_updated_at
  BEFORE UPDATE ON public.habits
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER trg_habit_logs_updated_at
  BEFORE UPDATE ON public.habit_logs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 2. Auto-provision profile + user_settings when a new auth user signs up
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_display_name TEXT;
BEGIN
  v_display_name := COALESCE(
    NULLIF(trim(NEW.raw_user_meta_data ->> 'display_name'), ''),
    NULLIF(split_part(COALESCE(NEW.email, ''), '@', 1), ''),
    'Operator'
  );
  v_display_name := left(v_display_name, 80);

  INSERT INTO public.profiles (id, display_name)
  VALUES (NEW.id, v_display_name)
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.user_settings (user_id)
  VALUES (NEW.id)
  ON CONFLICT (user_id) DO NOTHING;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 3. Append-only goal progress ledger: compute delta & sync goals.current_value atomically
CREATE OR REPLACE FUNCTION public.handle_goal_progress_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_previous_value NUMERIC(14,2);
BEGIN
  SELECT current_value INTO v_previous_value
  FROM public.goals
  WHERE id = NEW.goal_id AND user_id = NEW.user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Goal not found or not owned by authenticated user';
  END IF;

  NEW.delta := NEW.recorded_value - v_previous_value;

  PERFORM set_config('mehana.syncing_goal_progress', 'on', true);

  UPDATE public.goals
  SET current_value = NEW.recorded_value,
      updated_at = now()
  WHERE id = NEW.goal_id AND user_id = NEW.user_id;

  PERFORM set_config('mehana.syncing_goal_progress', 'off', true);

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_goal_progress_before_insert
  BEFORE INSERT ON public.goal_progress_logs
  FOR EACH ROW EXECUTE FUNCTION public.handle_goal_progress_insert();

-- 3b. Block direct client edits to goals.current_value (must flow via goal_progress_logs)
CREATE OR REPLACE FUNCTION public.prevent_direct_goal_current_value_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.current_value IS DISTINCT FROM OLD.current_value
     AND COALESCE(current_setting('mehana.syncing_goal_progress', true), 'off') <> 'on' THEN
    RAISE EXCEPTION 'goals.current_value is read-only; insert a row into goal_progress_logs instead';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_goals_protect_current_value
  BEFORE UPDATE OF current_value ON public.goals
  FOR EACH ROW EXECUTE FUNCTION public.prevent_direct_goal_current_value_update();

-- 4. Keep time_entries.duration_minutes consistent when ended_at is set
CREATE OR REPLACE FUNCTION public.compute_time_entry_duration()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.ended_at IS NOT NULL THEN
    NEW.duration_minutes := GREATEST(0, ROUND(EXTRACT(EPOCH FROM (NEW.ended_at - NEW.started_at)) / 60.0)::int);
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_time_entries_compute_duration
  BEFORE INSERT OR UPDATE OF started_at, ended_at ON public.time_entries
  FOR EACH ROW EXECUTE FUNCTION public.compute_time_entry_duration();

-- 5. Restrict SECURITY DEFINER trigger functions from direct RPC invocation
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_goal_progress_insert() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.prevent_direct_goal_current_value_update() FROM PUBLIC, anon, authenticated;
