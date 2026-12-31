import { GOAL_CATEGORIES, GOAL_CATEGORY_LABELS } from '@/lib/constants';
import {
  addDaysToDateString,
  formatMonthYear,
  formatShortDate,
  getMonthDateStrings,
  getMonthEndDateString,
  getMonthPrefix,
  getMonthStartDateString,
  getTodayInTimezone,
  getWeekStartDateString,
} from '@/lib/dates';
import {
  calculateDailyHabitsOverview,
  calculateHabitStats,
  type HabitStats,
} from '@/lib/habits';
import {
  calculateCalendarYearProgress,
  calculateGoalProgress,
  isTaskOverdue,
} from '@/lib/metrics';
import type { Database, GoalCategory, WeekStartDay } from '@/types/database';

export type AnalyticsTimeframe = 'daily' | 'weekly' | 'monthly' | 'yearly';

type GoalRow = Database['public']['Tables']['goals']['Row'];
type MilestoneRow = Database['public']['Tables']['goal_milestones']['Row'];
type ProgressLogRow = Database['public']['Tables']['goal_progress_logs']['Row'];
type TaskRow = Database['public']['Tables']['tasks']['Row'];
type TimeEntryRow = Database['public']['Tables']['time_entries']['Row'];
type TaskTimeSummaryRow = Database['public']['Views']['task_time_summary']['Row'];
type LearningLogRow = Database['public']['Tables']['learning_logs']['Row'];
type HabitRow = Database['public']['Tables']['habits']['Row'];
type HabitLogRow = Database['public']['Tables']['habit_logs']['Row'];

export interface AnalyticsBucket {
  key: string;
  label: string;
  fromDate: string;
  toDate: string;
}

export interface AnalyticsPeriodRange {
  timeframe: AnalyticsTimeframe;
  fromDate: string;
  toDate: string;
  label: string;
  buckets: AnalyticsBucket[];
}

const MONTH_SHORT_LABELS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function safePercent(numerator: number, denominator: number): number | null {
  if (denominator <= 0) return null;
  return round1((numerator / denominator) * 100);
}

/**
 * Converts a UTC ISO timestamp (e.g. completed_at, recorded_at) to YYYY-MM-DD
 * in the user's configured IANA timezone.
 */
export function getDateInTimezoneFromTimestamp(
  isoTimestamp: string,
  timezone: string
): string {
  const parsed = new Date(isoTimestamp);
  if (Number.isNaN(parsed.getTime())) {
    return isoTimestamp.slice(0, 10);
  }
  return getTodayInTimezone(timezone, parsed);
}

/**
 * Computes timezone-aware period boundaries and trend buckets for the selected timeframe.
 */
export function getAnalyticsPeriodRange(
  timeframe: AnalyticsTimeframe,
  todayIso: string,
  weekStartsOn: WeekStartDay = 'saturday'
): AnalyticsPeriodRange {
  if (timeframe === 'daily') {
    // Today focus + 7-day trailing daily buckets for context
    const fromDate = addDaysToDateString(todayIso, -6);
    const buckets: AnalyticsBucket[] = Array.from({ length: 7 }, (_, idx) => {
      const date = addDaysToDateString(fromDate, idx);
      return {
        key: date,
        label: date === todayIso ? 'Today' : formatShortDate(date),
        fromDate: date,
        toDate: date,
      };
    });
    return {
      timeframe,
      fromDate,
      toDate: todayIso,
      label: `Last 7 Days (ending ${formatShortDate(todayIso)})`,
      buckets,
    };
  }

  if (timeframe === 'weekly') {
    // Current week + 3 preceding weeks
    const currentWeekStart = getWeekStartDateString(todayIso, weekStartsOn);
    const fromDate = addDaysToDateString(currentWeekStart, -21);
    const toDate = addDaysToDateString(currentWeekStart, 6);
    const buckets: AnalyticsBucket[] = Array.from({ length: 4 }, (_, idx) => {
      const start = addDaysToDateString(fromDate, idx * 7);
      const end = addDaysToDateString(start, 6);
      return {
        key: start,
        label: idx === 3 ? 'This Wk' : formatShortDate(start),
        fromDate: start,
        toDate: end,
      };
    });
    return {
      timeframe,
      fromDate,
      toDate,
      label: `${formatShortDate(fromDate)} – ${formatShortDate(toDate)}`,
      buckets,
    };
  }

  if (timeframe === 'monthly') {
    const fromDate = getMonthStartDateString(todayIso);
    const toDate = getMonthEndDateString(todayIso);
    const monthDays = getMonthDateStrings(todayIso);
    const buckets: AnalyticsBucket[] = [];
    for (let i = 0; i < monthDays.length; i += 7) {
      const slice = monthDays.slice(i, i + 7);
      const start = slice[0];
      const end = slice[slice.length - 1];
      buckets.push({
        key: `${start}_${end}`,
        label: `W${Math.floor(i / 7) + 1}`,
        fromDate: start,
        toDate: end,
      });
    }
    return {
      timeframe,
      fromDate,
      toDate,
      label: formatMonthYear(todayIso),
      buckets,
    };
  }

  // Yearly
  const year = todayIso.slice(0, 4);
  const fromDate = `${year}-01-01`;
  const toDate = `${year}-12-31`;
  const buckets: AnalyticsBucket[] = MONTH_SHORT_LABELS.map((monthLabel, idx) => {
    const mm = String(idx + 1).padStart(2, '0');
    const sample = `${year}-${mm}-01`;
    return {
      key: `${year}-${mm}`,
      label: monthLabel,
      fromDate: sample,
      toDate: getMonthEndDateString(sample),
    };
  });
  return {
    timeframe,
    fromDate,
    toDate,
    label: `Year ${year}`,
    buckets,
  };
}

// =============================================================================
// A. Task Completion & Overdue Trends
// =============================================================================

export interface TaskTrendBucket {
  key: string;
  label: string;
  total: number;
  completed: number;
  planned: number;
  inProgress: number;
  overdue: number;
  completionRate: number | null;
}

export interface TaskAnalyticsSummary {
  total: number;
  completed: number;
  planned: number;
  inProgress: number;
  overdue: number;
  cancelledExcluded: number;
  completionRate: number | null;
  buckets: TaskTrendBucket[];
}

function getTaskEffectiveDate(task: TaskRow, timezone: string): string {
  if (task.due_date) return task.due_date;
  if (task.completed_at) return getDateInTimezoneFromTimestamp(task.completed_at, timezone);
  return getDateInTimezoneFromTimestamp(task.created_at, timezone);
}

export function computeTaskAnalytics(
  tasks: TaskRow[],
  range: AnalyticsPeriodRange,
  todayIso: string,
  timezone: string
): TaskAnalyticsSummary {
  let cancelledExcluded = 0;
  const activeInRange: { task: TaskRow; date: string }[] = [];

  for (const task of tasks) {
    const date = getTaskEffectiveDate(task, timezone);
    if (date < range.fromDate || date > range.toDate) continue;
    if (task.status === 'cancelled') {
      cancelledExcluded += 1;
      continue;
    }
    activeInRange.push({ task, date });
  }

  let completed = 0;
  let planned = 0;
  let inProgress = 0;
  let overdue = 0;

  for (const { task } of activeInRange) {
    if (task.status === 'completed') completed += 1;
    else if (task.status === 'in_progress') inProgress += 1;
    else if (task.status === 'planned') planned += 1;

    if (isTaskOverdue(task, todayIso)) overdue += 1;
  }

  const total = activeInRange.length;

  const buckets: TaskTrendBucket[] = range.buckets.map((bucket) => {
    const items = activeInRange.filter(
      (item) => item.date >= bucket.fromDate && item.date <= bucket.toDate
    );
    const bCompleted = items.filter((i) => i.task.status === 'completed').length;
    const bPlanned = items.filter((i) => i.task.status === 'planned').length;
    const bInProgress = items.filter((i) => i.task.status === 'in_progress').length;
    const bOverdue = items.filter((i) => isTaskOverdue(i.task, todayIso)).length;
    return {
      key: bucket.key,
      label: bucket.label,
      total: items.length,
      completed: bCompleted,
      planned: bPlanned,
      inProgress: bInProgress,
      overdue: bOverdue,
      completionRate: safePercent(bCompleted, items.length),
    };
  });

  return {
    total,
    completed,
    planned,
    inProgress,
    overdue,
    cancelledExcluded,
    completionRate: safePercent(completed, total),
    buckets,
  };
}

// =============================================================================
// B. Goal Progress Trajectories
// =============================================================================

export interface GoalTrajectoryPoint {
  id: string;
  date: string;
  recordedValue: number;
  delta: number;
  percent: number | null;
  note: string | null;
}

export interface GoalTrajectoryItem {
  goalId: string;
  title: string;
  category: GoalCategory;
  status: GoalRow['status'];
  horizon: GoalRow['horizon'];
  currentPercent: number | null;
  progressLabel: string;
  targetValue: number | null;
  targetUnit: string | null;
  points: GoalTrajectoryPoint[];
  logsInPeriod: number;
}

export interface GoalAnalyticsSummary {
  activeGoalsCount: number;
  completedGoalsCount: number;
  measurableGoalsCount: number;
  averageProgressPercent: number | null;
  calendarElapsedPercent: number;
  focusYear: number;
  totalLogsInPeriod: number;
  trajectories: GoalTrajectoryItem[];
}

export function computeGoalTrajectories(
  goals: GoalRow[],
  milestones: MilestoneRow[],
  progressLogs: ProgressLogRow[],
  range: AnalyticsPeriodRange,
  focusYear: number,
  timezone: string,
  referenceDate: Date = new Date()
): GoalAnalyticsSummary {
  const milestonesByGoal = new Map<string, MilestoneRow[]>();
  for (const m of milestones) {
    const arr = milestonesByGoal.get(m.goal_id) ?? [];
    arr.push(m);
    milestonesByGoal.set(m.goal_id, arr);
  }

  const logsByGoal = new Map<string, ProgressLogRow[]>();
  for (const log of progressLogs) {
    const arr = logsByGoal.get(log.goal_id) ?? [];
    arr.push(log);
    logsByGoal.set(log.goal_id, arr);
  }

  const activeGoals = goals.filter((g) => g.status !== 'archived');
  const completedGoalsCount = activeGoals.filter((g) => g.status === 'completed').length;

  let measurableSum = 0;
  let measurableGoalsCount = 0;
  let totalLogsInPeriod = 0;

  const trajectories: GoalTrajectoryItem[] = activeGoals.map((goal) => {
    const gm = milestonesByGoal.get(goal.id) ?? [];
    const currentProgress = calculateGoalProgress(goal, gm);
    if (currentProgress.percent !== null) {
      measurableGoalsCount += 1;
      measurableSum += currentProgress.percent;
    }

    const goalLogs = [...(logsByGoal.get(goal.id) ?? [])].sort((a, b) =>
      a.recorded_at.localeCompare(b.recorded_at)
    );
    const target = goal.target_value !== null && Number(goal.target_value) > 0
      ? Number(goal.target_value)
      : null;

    const points: GoalTrajectoryPoint[] = goalLogs.map((log) => {
      const date = getDateInTimezoneFromTimestamp(log.recorded_at, timezone);
      const val = Number(log.recorded_value) || 0;
      return {
        id: log.id,
        date,
        recordedValue: val,
        delta: Number(log.delta) || 0,
        percent:
          target !== null ? Math.min(100, Math.max(0, round1((val / target) * 100))) : null,
        note: log.note,
      };
    });

    const logsInPeriod = points.filter(
      (p) => p.date >= range.fromDate && p.date <= range.toDate
    ).length;
    totalLogsInPeriod += logsInPeriod;

    return {
      goalId: goal.id,
      title: goal.title,
      category: goal.category,
      status: goal.status,
      horizon: goal.horizon,
      currentPercent: currentProgress.percent,
      progressLabel: currentProgress.label,
      targetValue: target,
      targetUnit: goal.target_unit,
      points,
      logsInPeriod,
    };
  });

  // Prioritize goals with progress logs, then measurable progress
  trajectories.sort(
    (a, b) =>
      b.points.length - a.points.length ||
      (b.currentPercent ?? -1) - (a.currentPercent ?? -1)
  );

  return {
    activeGoalsCount: activeGoals.length,
    completedGoalsCount,
    measurableGoalsCount,
    averageProgressPercent:
      measurableGoalsCount > 0 ? round1(measurableSum / measurableGoalsCount) : null,
    calendarElapsedPercent: calculateCalendarYearProgress(focusYear, referenceDate),
    focusYear,
    totalLogsInPeriod,
    trajectories,
  };
}

// =============================================================================
// C. Learning Hours & Tracked Execution Time (No Silent Double-Counting)
// =============================================================================

export interface CategoryTimeItem {
  key: string;
  label: string;
  executionMinutes: number;
  learningMinutes: number;
  linkedOverlapMinutes: number;
  uniqueTotalMinutes: number;
  learningSessions: number;
  timeEntriesCount: number;
}

export interface TimeAnalyticsSummary {
  executionMinutes: number;
  learningMinutes: number;
  linkedOverlapMinutes: number;
  uniqueTotalMinutes: number;
  learningSessions: number;
  timeEntriesCount: number;
  categories: CategoryTimeItem[];
  buckets: {
    key: string;
    label: string;
    executionMinutes: number;
    learningMinutes: number;
  }[];
}

export function computeCategoryTimeAnalytics(
  timeEntries: TimeEntryRow[],
  learningLogs: LearningLogRow[],
  range: AnalyticsPeriodRange
): TimeAnalyticsSummary {
  const entriesInRange = timeEntries.filter(
    (e) => e.entry_date >= range.fromDate && e.entry_date <= range.toDate
  );
  const logsInRange = learningLogs.filter(
    (l) => !l.archived_at && l.entry_date >= range.fromDate && l.entry_date <= range.toDate
  );

  const learningLogById = new Map<string, LearningLogRow>();
  for (const log of logsInRange) {
    learningLogById.set(log.id, log);
  }

  const byCat = new Map<string, CategoryTimeItem>();
  const ensureCat = (key: string, label: string): CategoryTimeItem => {
    const existing = byCat.get(key);
    if (existing) return existing;
    const item: CategoryTimeItem = {
      key,
      label,
      executionMinutes: 0,
      learningMinutes: 0,
      linkedOverlapMinutes: 0,
      uniqueTotalMinutes: 0,
      learningSessions: 0,
      timeEntriesCount: 0,
    };
    byCat.set(key, item);
    return item;
  };

  let totalExecution = 0;
  let totalLearning = 0;
  let totalOverlap = 0;

  for (const entry of entriesInRange) {
    const mins = Math.max(0, entry.duration_minutes ?? 0);
    const cat = ensureCat(entry.category, GOAL_CATEGORY_LABELS[entry.category]);
    cat.executionMinutes += mins;
    cat.timeEntriesCount += 1;
    totalExecution += mins;

    // Avoid silent double-counting when a time_entry is linked to a learning_log
    if (entry.learning_log_id && learningLogById.has(entry.learning_log_id)) {
      const linkedLog = learningLogById.get(entry.learning_log_id)!;
      const overlap = Math.min(mins, Math.max(0, linkedLog.duration_minutes ?? 0));
      cat.linkedOverlapMinutes += overlap;
      totalOverlap += overlap;
    }
  }

  for (const log of logsInRange) {
    const mins = Math.max(0, log.duration_minutes ?? 0);
    const key = log.category ?? 'general';
    const label = log.category ? GOAL_CATEGORY_LABELS[log.category] : 'General Learning';
    const cat = ensureCat(key, label);
    cat.learningMinutes += mins;
    cat.learningSessions += 1;
    totalLearning += mins;
  }

  const categories = Array.from(byCat.values())
    .map((c) => ({
      ...c,
      uniqueTotalMinutes: Math.max(
        0,
        c.executionMinutes + c.learningMinutes - c.linkedOverlapMinutes
      ),
    }))
    .filter((c) => c.executionMinutes > 0 || c.learningMinutes > 0 || c.learningSessions > 0)
    .sort((a, b) => b.uniqueTotalMinutes - a.uniqueTotalMinutes);

  // Include consistent ordering check if categories exist
  void GOAL_CATEGORIES;

  const buckets = range.buckets.map((bucket) => {
    const execMins = entriesInRange
      .filter((e) => e.entry_date >= bucket.fromDate && e.entry_date <= bucket.toDate)
      .reduce((acc, e) => acc + Math.max(0, e.duration_minutes ?? 0), 0);
    const learnMins = logsInRange
      .filter((l) => l.entry_date >= bucket.fromDate && l.entry_date <= bucket.toDate)
      .reduce((acc, l) => acc + Math.max(0, l.duration_minutes ?? 0), 0);
    return {
      key: bucket.key,
      label: bucket.label,
      executionMinutes: execMins,
      learningMinutes: learnMins,
    };
  });

  return {
    executionMinutes: totalExecution,
    learningMinutes: totalLearning,
    linkedOverlapMinutes: totalOverlap,
    uniqueTotalMinutes: Math.max(0, totalExecution + totalLearning - totalOverlap),
    learningSessions: logsInRange.length,
    timeEntriesCount: entriesInRange.length,
    categories,
    buckets,
  };
}

// =============================================================================
// D. Planned vs. Actual Variance (task_time_summary view)
// =============================================================================

export interface PlannedVsActualItem {
  taskId: string;
  title: string;
  category: GoalCategory;
  status: TaskRow['status'];
  dueDate: string | null;
  estimatedMinutes: number;
  actualMinutes: number;
  deltaMinutes: number; // actual - estimated (+ = over, - = under)
  variancePercent: number | null;
}

export interface PlannedVsActualSummary {
  comparableCount: number;
  unestimatedWithTimeCount: number;
  totalEstimatedMinutes: number;
  totalActualMinutes: number;
  deltaMinutes: number;
  variancePercent: number | null;
  items: PlannedVsActualItem[];
}

export function computePlannedVsActualAnalytics(
  tasks: TaskRow[],
  timeSummaries: TaskTimeSummaryRow[],
  range: AnalyticsPeriodRange,
  timezone: string
): PlannedVsActualSummary {
  const summaryByTask = new Map<string, TaskTimeSummaryRow>();
  for (const row of timeSummaries) {
    summaryByTask.set(row.task_id, row);
  }

  let totalEstimatedMinutes = 0;
  let totalActualMinutes = 0;
  let unestimatedWithTimeCount = 0;
  const items: PlannedVsActualItem[] = [];

  for (const task of tasks) {
    if (task.status === 'cancelled') continue;
    const date = getTaskEffectiveDate(task, timezone);
    if (date < range.fromDate || date > range.toDate) continue;

    const summary = summaryByTask.get(task.id);
    const est = summary?.estimated_minutes ?? task.estimated_minutes;
    const actual = Math.max(0, summary?.actual_minutes ?? 0);

    if (est !== null && est > 0) {
      const delta = actual - est;
      totalEstimatedMinutes += est;
      totalActualMinutes += actual;
      items.push({
        taskId: task.id,
        title: task.title,
        category: task.category,
        status: task.status,
        dueDate: task.due_date,
        estimatedMinutes: est,
        actualMinutes: actual,
        deltaMinutes: delta,
        variancePercent: round1((delta / est) * 100),
      });
    } else if (actual > 0) {
      unestimatedWithTimeCount += 1;
    }
  }

  items.sort((a, b) => Math.abs(b.deltaMinutes) - Math.abs(a.deltaMinutes));

  const deltaMinutes = totalActualMinutes - totalEstimatedMinutes;

  return {
    comparableCount: items.length,
    unestimatedWithTimeCount,
    totalEstimatedMinutes,
    totalActualMinutes,
    deltaMinutes,
    variancePercent:
      totalEstimatedMinutes > 0
        ? round1((deltaMinutes / totalEstimatedMinutes) * 100)
        : null,
    items,
  };
}

// =============================================================================
// E. Habit Consistency Summary (reuses calculateHabitStats)
// =============================================================================

export interface HabitAnalyticsRow {
  habit: HabitRow;
  stats: HabitStats;
}

export interface HabitAnalyticsSummary {
  activeCount: number;
  todayCompleted: number;
  todayScheduled: number;
  todayPercent: number | null;
  avgWeeklyConsistency: number | null;
  avgMonthlyConsistency: number | null;
  bestCurrentStreak: { name: string; count: number; unit: 'days' | 'weeks' } | null;
  rows: HabitAnalyticsRow[];
}

export function computeHabitAnalyticsSummary(
  habits: HabitRow[],
  habitLogs: HabitLogRow[],
  todayIso: string,
  weekStartsOn: WeekStartDay = 'saturday'
): HabitAnalyticsSummary {
  const logsByHabit = new Map<string, HabitLogRow[]>();
  for (const log of habitLogs) {
    const arr = logsByHabit.get(log.habit_id) ?? [];
    arr.push(log);
    logsByHabit.set(log.habit_id, arr);
  }

  const overview = calculateDailyHabitsOverview(habits, logsByHabit, todayIso);
  const activeHabits = habits.filter((h) => !h.archived_at);

  let weeklySum = 0;
  let weeklyCount = 0;
  let monthlySum = 0;
  let monthlyCount = 0;
  let bestCurrentStreak: { name: string; count: number; unit: 'days' | 'weeks' } | null =
    null;

  const rows: HabitAnalyticsRow[] = activeHabits
    .map((habit) => {
      const stats = calculateHabitStats(
        habit,
        logsByHabit.get(habit.id) ?? [],
        todayIso,
        weekStartsOn
      );
      if (stats.weeklyConsistency.percent !== null) {
        weeklySum += stats.weeklyConsistency.percent;
        weeklyCount += 1;
      }
      if (stats.monthlyConsistency.percent !== null) {
        monthlySum += stats.monthlyConsistency.percent;
        monthlyCount += 1;
      }
      if (
        stats.currentStreak > 0 &&
        (!bestCurrentStreak || stats.currentStreak > bestCurrentStreak.count)
      ) {
        bestCurrentStreak = {
          name: habit.name,
          count: stats.currentStreak,
          unit: stats.streakUnit,
        };
      }
      return { habit, stats };
    })
    .sort(
      (a, b) =>
        (b.stats.weeklyConsistency.percent ?? -1) -
          (a.stats.weeklyConsistency.percent ?? -1) ||
        b.stats.currentStreak - a.stats.currentStreak
    );

  return {
    activeCount: activeHabits.length,
    todayCompleted: overview.completedCount,
    todayScheduled: overview.scheduledCount,
    todayPercent: overview.percent,
    avgWeeklyConsistency: weeklyCount > 0 ? round1(weeklySum / weeklyCount) : null,
    avgMonthlyConsistency: monthlyCount > 0 ? round1(monthlySum / monthlyCount) : null,
    bestCurrentStreak,
    rows,
  };
}

export function getMonthPrefixForAnalytics(dateIso: string): string {
  return getMonthPrefix(dateIso);
}
