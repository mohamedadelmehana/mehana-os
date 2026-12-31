-- MEHANA OS 2027
-- Migration 006: Phase 4 Enhancements for Habits Tracker & Learning Journal
-- Additive, backward-compatible, reversible migration.
-- Existing RLS policies and authenticated GRANTs automatically cover new columns.

-- =============================================================================
-- 1. Habits visual customization & optional daily target
-- =============================================================================
ALTER TABLE public.habits
  ADD COLUMN IF NOT EXISTS icon TEXT NOT NULL DEFAULT 'repeat'
    CHECK (char_length(trim(icon)) BETWEEN 1 AND 40),
  ADD COLUMN IF NOT EXISTS color TEXT NOT NULL DEFAULT '#3B82F6'
    CHECK (color ~ '^#[0-9A-Fa-f]{6}$'),
  ADD COLUMN IF NOT EXISTS daily_target TEXT
    CHECK (daily_target IS NULL OR char_length(trim(daily_target)) BETWEEN 1 AND 80);

-- =============================================================================
-- 2. Learning Journal category & safe archive support
-- =============================================================================
ALTER TABLE public.learning_logs
  ADD COLUMN IF NOT EXISTS category public.goal_category,
  ADD COLUMN IF NOT EXISTS archived_at TIMESTAMPTZ;

-- Helpful indexes for filtering active vs archived entries & category queries
CREATE INDEX IF NOT EXISTS idx_learning_user_archived_date
  ON public.learning_logs (user_id, archived_at, entry_date DESC);

CREATE INDEX IF NOT EXISTS idx_learning_user_category
  ON public.learning_logs (user_id, category)
  WHERE archived_at IS NULL;

-- =============================================================================
-- Rollback instructions (run manually only if reverting Phase 4 migration):
--   DROP INDEX IF EXISTS public.idx_learning_user_category;
--   DROP INDEX IF EXISTS public.idx_learning_user_archived_date;
--   ALTER TABLE public.learning_logs
--     DROP COLUMN IF EXISTS archived_at,
--     DROP COLUMN IF EXISTS category;
--   ALTER TABLE public.habits
--     DROP COLUMN IF EXISTS daily_target,
--     DROP COLUMN IF EXISTS color,
--     DROP COLUMN IF EXISTS icon;
-- =============================================================================
