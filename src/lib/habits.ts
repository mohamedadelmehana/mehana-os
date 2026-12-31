import {
  Activity,
  BookOpen,
  Brain,
  Code2,
  Droplets,
  Dumbbell,
  Flame,
  Heart,
  Languages,
  Moon,
  PenLine,
  Repeat,
  Sun,
  Target,
  Timer,
  Zap,
  type LucideIcon,
} from 'lucide-react';
import {
  addDaysToDateString,
  getDayOfWeekFromDateString,
  getMonthDateStrings,
  getMonthEndDateString,
  getMonthStartDateString,
  getWeekStartDateString,
} from '@/lib/dates';
import type { Database, WeekStartDay } from '@/types/database';

type HabitRow = Database['public']['Tables']['habits']['Row'];
type HabitLogRow = Database['public']['Tables']['habit_logs']['Row'];

export interface HabitIconOption {
  key: string;
  label: string;
  icon: LucideIcon;
}

export const HABIT_ICONS: HabitIconOption[] = [
  { key: 'repeat', label: 'Repeat', icon: Repeat },
  { key: 'flame', label: 'Flame', icon: Flame },
  { key: 'code', label: 'Coding', icon: Code2 },
  { key: 'book', label: 'Reading', icon: BookOpen },
  { key: 'dumbbell', label: 'Workout', icon: Dumbbell },
  { key: 'brain', label: 'Focus', icon: Brain },
  { key: 'languages', label: 'Language', icon: Languages },
  { key: 'droplets', label: 'Hydrate', icon: Droplets },
  { key: 'moon', label: 'Sleep', icon: Moon },
  { key: 'sun', label: 'Morning', icon: Sun },
  { key: 'heart', label: 'Health', icon: Heart },
  { key: 'pen', label: 'Write', icon: PenLine },
  { key: 'timer', label: 'Deep Work', icon: Timer },
  { key: 'activity', label: 'Activity', icon: Activity },
  { key: 'target', label: 'Goal', icon: Target },
  { key: 'zap', label: 'Energy', icon: Zap },
];

export const HABIT_ICON_MAP: Record<string, LucideIcon> = Object.fromEntries(
  HABIT_ICONS.map((item) => [item.key, item.icon])
);

export function getHabitIcon(key: string | null | undefined): LucideIcon {
  if (!key) return Repeat;
  return HABIT_ICON_MAP[key] ?? Repeat;
}

export const HABIT_COLORS = [
  { hex: '#3B82F6', label: 'Blue' },
  { hex: '#10B981', label: 'Emerald' },
  { hex: '#8B5CF6', label: 'Violet' },
  { hex: '#F59E0B', label: 'Amber' },
  { hex: '#EC4899', label: 'Rose' },
  { hex: '#06B6D4', label: 'Cyan' },
  { hex: '#F97316', label: 'Orange' },
  { hex: '#64748B', label: 'Slate' },
] as const;

export const WEEKDAY_OPTIONS = [
  { value: 6, short: 'Sat', label: 'Saturday' },
  { value: 0, short: 'Sun', label: 'Sunday' },
  { value: 1, short: 'Mon', label: 'Monday' },
  { value: 2, short: 'Tue', label: 'Tuesday' },
  { value: 3, short: 'Wed', label: 'Wednesday' },
  { value: 4, short: 'Thu', label: 'Thursday' },
  { value: 5, short: 'Fri', label: 'Friday' },
] as const;

export function formatHabitSchedule(
  habit: Pick<HabitRow, 'schedule_type' | 'schedule_days' | 'target_per_week'>
): string {
  if (habit.schedule_type === 'daily') return 'Every day';
  if (habit.schedule_type === 'weekly_count') {
    const n = habit.target_per_week ?? 1;
    return `${n}x / week`;
  }
  const days = habit.schedule_days ?? [];
  if (days.length === 7) return 'Every day';
  const sorted = WEEKDAY_OPTIONS.filter((d) => days.includes(d.value)).map((d) => d.short);
  return sorted.length > 0 ? sorted.join(', ') : 'Custom weekdays';
}

/**
 * Returns true if the habit is scheduled on a given YYYY-MM-DD date.
 * - Dates before start_date are never scheduled.
 * - 'daily': every day >= start_date.
 * - 'weekdays': only days whose UTC weekday (0=Sun..6=Sat) is in schedule_days.
 * - 'weekly_count': every day >= start_date is eligible (tracked against weekly target).
 */
export function isHabitScheduledOnDate(
  habit: Pick<HabitRow, 'schedule_type' | 'schedule_days' | 'start_date'>,
  dateIso: string
): boolean {
  if (dateIso < habit.start_date) return false;
  if (habit.schedule_type === 'daily') return true;
  if (habit.schedule_type === 'weekdays') {
    const dow = getDayOfWeekFromDateString(dateIso);
    return (habit.schedule_days ?? []).includes(dow);
  }
  return true;
}

export function isHabitStrictScheduledOnDate(
  habit: Pick<HabitRow, 'schedule_type' | 'schedule_days' | 'start_date'>,
  dateIso: string
): boolean {
  if (habit.schedule_type === 'weekly_count') {
    return dateIso >= habit.start_date;
  }
  return isHabitScheduledOnDate(habit, dateIso);
}

export interface ConsistencyMetric {
  completed: number;
  scheduled: number;
  percent: number | null;
}

export interface HabitStats {
  currentStreak: number;
  longestStreak: number;
  streakUnit: 'days' | 'weeks';
  totalCompletions: number;
  completionRate: ConsistencyMetric;
  weeklyConsistency: ConsistencyMetric;
  monthlyConsistency: ConsistencyMetric;
  completedToday: boolean;
  scheduledToday: boolean;
}

function buildCompletedSet(logs: Pick<HabitLogRow, 'log_date' | 'completed'>[]): Set<string> {
  const set = new Set<string>();
  for (const log of logs) {
    if (log.completed) {
      set.add(log.log_date);
    }
  }
  return set;
}

function roundPct(completed: number, total: number): number | null {
  if (total <= 0) return null;
  return Math.min(100, Math.round((completed / total) * 1000) / 10);
}

/**
 * Pure, database-backed analytics engine for a single habit.
 *
 * Streak rules:
 * - Respects user's timezone via caller-supplied `todayIso` (YYYY-MM-DD).
 * - Unscheduled days are SKIPPED (never counted as missed, never break a streak).
 * - Days before `habit.start_date` are ignored.
 * - If today is scheduled and NOT yet completed, the active streak does not break
 *   until the day ends (we start counting backward from yesterday).
 * - For `weekly_count` habits, streaks count consecutive weeks meeting `target_per_week`.
 */
export function calculateHabitStats(
  habit: Pick<
    HabitRow,
    'schedule_type' | 'schedule_days' | 'target_per_week' | 'start_date'
  >,
  logs: Pick<HabitLogRow, 'log_date' | 'completed'>[],
  todayIso: string,
  weekStartsOn: WeekStartDay = 'saturday'
): HabitStats {
  const completedSet = buildCompletedSet(logs);
  const completedToday = completedSet.has(todayIso);
  const scheduledToday = isHabitScheduledOnDate(habit, todayIso);
  const totalCompletions = completedSet.size;

  const weekStart = getWeekStartDateString(todayIso, weekStartsOn);
  const monthStart = getMonthStartDateString(todayIso);
  const monthEnd = getMonthEndDateString(todayIso);

  if (habit.schedule_type === 'weekly_count') {
    const targetPerWeek = Math.max(1, habit.target_per_week ?? 1);

    // Weekly consistency (current week)
    let weekCompleted = 0;
    for (let i = 0; i < 7; i += 1) {
      const d = addDaysToDateString(weekStart, i);
      if (d >= habit.start_date && d <= todayIso && completedSet.has(d)) {
        weekCompleted += 1;
      }
    }

    // Monthly consistency (current month up to today)
    const monthDays = getMonthDateStrings(todayIso).filter(
      (d) => d >= habit.start_date && d <= todayIso
    );
    const monthCompleted = monthDays.filter((d) => completedSet.has(d)).length;
    const monthScheduledApprox =
      monthDays.length > 0
        ? Math.max(1, Math.round((monthDays.length / 7) * targetPerWeek))
        : 0;

    // Overall completion rate across weeks since start_date
    let overallCompleted = 0;
    let overallScheduled = 0;
    if (habit.start_date <= todayIso) {
      const firstWeekStart = getWeekStartDateString(habit.start_date, weekStartsOn);
      let cursorWeek = firstWeekStart;
      let currentStreak = 0;
      let longestStreak = 0;
      let runningStreak = 0;
      const weekResults: { weekStart: string; hit: boolean; isCurrent: boolean }[] = [];

      while (cursorWeek <= weekStart) {
        let count = 0;
        for (let i = 0; i < 7; i += 1) {
          const d = addDaysToDateString(cursorWeek, i);
          if (d >= habit.start_date && d <= todayIso && completedSet.has(d)) {
            count += 1;
          }
        }
        overallCompleted += count;
        overallScheduled += targetPerWeek;
        const hit = count >= targetPerWeek;
        const isCurrent = cursorWeek === weekStart;
        weekResults.push({ weekStart: cursorWeek, hit, isCurrent });

        if (hit) {
          runningStreak += 1;
          if (runningStreak > longestStreak) longestStreak = runningStreak;
        } else if (!isCurrent) {
          runningStreak = 0;
        }

        cursorWeek = addDaysToDateString(cursorWeek, 7);
      }

      // Current streak walks backward; allow current incomplete week to stay neutral
      for (let i = weekResults.length - 1; i >= 0; i -= 1) {
        const w = weekResults[i];
        if (w.hit) {
          currentStreak += 1;
        } else if (w.isCurrent) {
          continue;
        } else {
          break;
        }
      }

      return {
        currentStreak,
        longestStreak,
        streakUnit: 'weeks',
        totalCompletions,
        completionRate: {
          completed: overallCompleted,
          scheduled: overallScheduled,
          percent: roundPct(overallCompleted, overallScheduled),
        },
        weeklyConsistency: {
          completed: weekCompleted,
          scheduled: targetPerWeek,
          percent: roundPct(weekCompleted, targetPerWeek),
        },
        monthlyConsistency: {
          completed: monthCompleted,
          scheduled: monthScheduledApprox,
          percent: roundPct(monthCompleted, monthScheduledApprox),
        },
        completedToday,
        scheduledToday,
      };
    }

    return {
      currentStreak: 0,
      longestStreak: 0,
      streakUnit: 'weeks',
      totalCompletions,
      completionRate: { completed: 0, scheduled: 0, percent: null },
      weeklyConsistency: { completed: 0, scheduled: 0, percent: null },
      monthlyConsistency: { completed: 0, scheduled: 0, percent: null },
      completedToday,
      scheduledToday,
    };
  }

  // Daily and weekday habits
  let currentStreak = 0;
  let longestStreak = 0;
  let overallScheduled = 0;
  let overallCompleted = 0;
  let weekScheduled = 0;
  let weekCompleted = 0;
  let monthScheduled = 0;
  let monthCompleted = 0;

  if (habit.start_date <= todayIso) {
    // Forward pass for longest streak & rates
    let runningStreak = 0;
    let cursor = habit.start_date;
    while (cursor <= todayIso) {
      if (isHabitScheduledOnDate(habit, cursor)) {
        overallScheduled += 1;
        const done = completedSet.has(cursor);
        if (done) {
          overallCompleted += 1;
          runningStreak += 1;
          if (runningStreak > longestStreak) longestStreak = runningStreak;
        } else if (cursor !== todayIso) {
          runningStreak = 0;
        }

        if (cursor >= weekStart && cursor <= todayIso) {
          weekScheduled += 1;
          if (done) weekCompleted += 1;
        }
        if (cursor >= monthStart && cursor <= monthEnd && cursor <= todayIso) {
          monthScheduled += 1;
          if (done) monthCompleted += 1;
        }
      }
      cursor = addDaysToDateString(cursor, 1);
    }

    // Backward pass for current streak (skipping unscheduled days; pending today doesn't break streak)
    let back = todayIso;
    while (back >= habit.start_date) {
      if (isHabitScheduledOnDate(habit, back)) {
        if (completedSet.has(back)) {
          currentStreak += 1;
        } else if (back === todayIso) {
          // Pending today does not break yesterday's streak yet.
        } else {
          break;
        }
      }
      back = addDaysToDateString(back, -1);
    }
  }

  return {
    currentStreak,
    longestStreak,
    streakUnit: 'days',
    totalCompletions,
    completionRate: {
      completed: overallCompleted,
      scheduled: overallScheduled,
      percent: roundPct(overallCompleted, overallScheduled),
    },
    weeklyConsistency: {
      completed: weekCompleted,
      scheduled: weekScheduled,
      percent: roundPct(weekCompleted, weekScheduled),
    },
    monthlyConsistency: {
      completed: monthCompleted,
      scheduled: monthScheduled,
      percent: roundPct(monthCompleted, monthScheduled),
    },
    completedToday,
    scheduledToday,
  };
}

export type CalendarDayState =
  | 'completed'
  | 'missed'
  | 'pending_today'
  | 'unscheduled'
  | 'before_start'
  | 'future';

export interface HabitCalendarDay {
  date: string;
  state: CalendarDayState;
}

export function buildHabitHistoryCalendar(
  habit: Pick<HabitRow, 'schedule_type' | 'schedule_days' | 'start_date'>,
  logs: Pick<HabitLogRow, 'log_date' | 'completed'>[],
  dates: string[],
  todayIso: string
): HabitCalendarDay[] {
  const completedSet = buildCompletedSet(logs);
  return dates.map((date) => {
    if (date < habit.start_date) return { date, state: 'before_start' };
    if (date > todayIso) return { date, state: 'future' };
    if (completedSet.has(date)) return { date, state: 'completed' };
    if (!isHabitScheduledOnDate(habit, date)) return { date, state: 'unscheduled' };
    if (date === todayIso) return { date, state: 'pending_today' };
    return { date, state: 'missed' };
  });
}

export interface DailyHabitsOverview {
  scheduledCount: number;
  completedCount: number;
  remainingCount: number;
  percent: number | null;
}

export function calculateDailyHabitsOverview(
  habits: HabitRow[],
  logsByHabit: Map<string, HabitLogRow[]>,
  todayIso: string
): DailyHabitsOverview {
  const activeHabits = habits.filter((h) => !h.archived_at);
  const scheduled = activeHabits.filter((h) => isHabitScheduledOnDate(h, todayIso));
  const completed = scheduled.filter((h) =>
    (logsByHabit.get(h.id) ?? []).some((l) => l.log_date === todayIso && l.completed)
  );
  const scheduledCount = scheduled.length;
  const completedCount = completed.length;
  return {
    scheduledCount,
    completedCount,
    remainingCount: Math.max(0, scheduledCount - completedCount),
    percent: roundPct(completedCount, scheduledCount),
  };
}
