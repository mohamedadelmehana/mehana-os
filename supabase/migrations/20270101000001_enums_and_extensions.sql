-- MEHANA OS 2027
-- Migration 001: Extensions, Domain Enums, and Shared Utility Functions

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Goal categories (7 fixed pillars)
CREATE TYPE public.goal_category AS ENUM (
  'career_programming',
  'university_education',
  'english_communication',
  'personal_development',
  'financial',
  'health_fitness',
  'projects_entrepreneurship'
);

CREATE TYPE public.goal_horizon AS ENUM (
  'yearly',
  'quarterly',
  'monthly',
  'weekly'
);

CREATE TYPE public.priority_level AS ENUM (
  'low',
  'medium',
  'high',
  'critical'
);

CREATE TYPE public.goal_status AS ENUM (
  'planned',
  'in_progress',
  'completed',
  'paused',
  'archived'
);

CREATE TYPE public.task_status AS ENUM (
  'planned',
  'in_progress',
  'completed',
  'cancelled'
);

CREATE TYPE public.project_status AS ENUM (
  'planned',
  'active',
  'on_hold',
  'completed',
  'archived'
);

CREATE TYPE public.habit_schedule_type AS ENUM (
  'daily',
  'weekdays',
  'weekly_count'
);

CREATE TYPE public.week_start_day AS ENUM (
  'saturday',
  'sunday',
  'monday'
);

CREATE TYPE public.ai_report_type AS ENUM (
  'daily_analysis',
  'weekly_report',
  'monthly_review',
  'goal_evaluation',
  'blocker_analysis',
  'improvement_plan',
  'task_prioritization',
  'goal_suggestions',
  'learning_analysis'
);

CREATE TYPE public.ai_report_status AS ENUM (
  'pending',
  'completed',
  'failed'
);

CREATE TYPE public.time_entry_source AS ENUM (
  'timer',
  'manual'
);

CREATE TYPE public.ai_usage_status AS ENUM (
  'ok',
  'rate_limited',
  'quota_exceeded',
  'provider_error'
);

-- Shared trigger helper to keep updated_at accurate
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;
