import { getDayOfYear, isLeapYear } from 'date-fns';
import type { Database } from '@/types/database';

type GoalRow = Database['public']['Tables']['goals']['Row'];
type MilestoneRow = Database['public']['Tables']['goal_milestones']['Row'];
type TaskRow = Database['public']['Tables']['tasks']['Row'];

export interface GoalProgressResult {
  percent: number | null;
  basis: 'target' | 'milestones' | 'none';
  label: string;
}

/**
 * Exact documented formula:
 * - If target_value > 0: clamp(current_value / target_value * 100, 0, 100)
 * - Else if milestones exist: completed / total * 100
 * - Else: null (never invent arbitrary percentages)
 */
export function calculateGoalProgress(
  goal: Pick<GoalRow, 'current_value' | 'target_value' | 'target_unit'>,
  milestones: Pick<MilestoneRow, 'is_completed'>[] = []
): GoalProgressResult {
  if (goal.target_value !== null && Number(goal.target_value) > 0) {
    const current = Number(goal.current_value) || 0;
    const target = Number(goal.target_value);
    const pct = Math.min(100, Math.max(0, (current / target) * 100));
    const unit = goal.target_unit ? ` ${goal.target_unit}` : '';
    return {
      percent: Math.round(pct * 10) / 10,
      basis: 'target',
      label: `${current} / ${target}${unit}`,
    };
  }

  if (milestones.length > 0) {
    const done = milestones.filter((m) => m.is_completed).length;
    const pct = (done / milestones.length) * 100;
    return {
      percent: Math.round(pct * 10) / 10,
      basis: 'milestones',
      label: `${done} / ${milestones.length} milestones`,
    };
  }

  return {
    percent: null,
    basis: 'none',
    label: 'No target set',
  };
}

/**
 * Calendar elapsed % — ALWAYS displayed separately from actual goal completion.
 */
export function calculateCalendarYearProgress(
  year: number,
  referenceDate: Date = new Date()
): number {
  if (referenceDate.getFullYear() < year) return 0;
  if (referenceDate.getFullYear() > year) return 100;
  const totalDays = isLeapYear(new Date(year, 0, 1)) ? 366 : 365;
  return Math.round((getDayOfYear(referenceDate) / totalDays) * 1000) / 10;
}

export interface TaskRateResult {
  completed: number;
  total: number;
  percent: number | null;
}

/**
 * Excludes cancelled tasks; returns null percent when denominator is 0.
 */
export function calculateTaskCompletionRate(
  tasks: Pick<TaskRow, 'status'>[]
): TaskRateResult {
  const active = tasks.filter((t) => t.status !== 'cancelled');
  const completed = active.filter((t) => t.status === 'completed').length;
  const total = active.length;
  return {
    completed,
    total,
    percent: total === 0 ? null : Math.round((completed / total) * 1000) / 10,
  };
}

export function isTaskOverdue(
  task: Pick<TaskRow, 'status' | 'due_date'>,
  todayIso: string
): boolean {
  if (!task.due_date) return false;
  if (task.status === 'completed' || task.status === 'cancelled') return false;
  return task.due_date < todayIso;
}

export function formatMinutes(minutes: number | null | undefined): string {
  if (minutes === null || minutes === undefined || minutes <= 0) return '0m';
  const hrs = Math.floor(minutes / 60);
  const mins = Math.round(minutes % 60);
  if (hrs === 0) return `${mins}m`;
  if (mins === 0) return `${hrs}h`;
  return `${hrs}h ${mins}m`;
}

export function todayDateString(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
