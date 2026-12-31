import * as React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Circle,
  Clock,
  Flame,
  Plus,
  Target,
  Timer,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { GOAL_CATEGORY_LABELS, GOAL_HORIZON_LABELS, PRIORITY_LABELS } from '@/lib/constants';
import {
  calculateCalendarYearProgress,
  calculateGoalProgress,
  calculateTaskCompletionRate,
  formatMinutes,
  isTaskOverdue,
} from '@/lib/metrics';
import {
  addDaysToDateString,
  diffDateStrings,
  formatLongDate,
  getTodayInTimezone,
  getWeekStartDateString,
} from '@/lib/dates';
import {
  calculateDailyHabitsOverview,
  calculateHabitStats,
  isHabitScheduledOnDate,
} from '@/lib/habits';
import {
  listAllMilestones,
  listGoals,
  type GoalRow,
  type MilestoneRow,
} from '@/lib/services/goalsService';
import {
  getActiveTimer,
  listTasks,
  listTimeEntries,
  setTaskStatus,
  type TaskRow,
  type TimeEntryRow,
} from '@/lib/services/tasksService';
import {
  completeHabitForDate,
  listHabitLogs,
  listHabits,
  undoHabitCompletionForDate,
  type HabitLogRow,
  type HabitRow,
} from '@/lib/services/habitsService';
import {
  listLearningEntries,
  type LearningEntryWithTags,
} from '@/lib/services/learningService';
import { GoalFormModal } from '@/features/goals/GoalFormModal';
import { TaskFormModal } from '@/features/tasks/TaskFormModal';
import { LearningEntryFormModal } from '@/features/learning/LearningEntryFormModal';
import { LiveTimerBadge } from '@/features/tasks/LiveTimerBadge';
import { useAuth } from '@/features/auth/AuthContext';
import { cn } from '@/lib/utils';

function getGreeting(timezone: string): string {
  try {
    const hour = Number(
      new Intl.DateTimeFormat('en-US', {
        hour: 'numeric',
        hour12: false,
        timeZone: timezone,
      }).format(new Date())
    );
    if (hour >= 5 && hour < 12) return 'Good morning';
    if (hour >= 12 && hour < 18) return 'Good afternoon';
    return 'Good evening';
  } catch {
    return 'Welcome back';
  }
}

function DailyProgressRing({
  percent,
  label,
  sublabel,
}: {
  percent: number | null;
  label: string;
  sublabel: string;
}) {
  const size = 96;
  const stroke = 6;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const safePct = percent === null ? 0 : Math.min(100, Math.max(0, percent));
  const dashOffset = circumference - (safePct / 100) * circumference;

  return (
    <div className="relative flex h-[96px] w-[96px] shrink-0 items-center justify-center">
      <svg width={size} height={size} className="-rotate-90" role="img" aria-label={label}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="hsl(var(--border))"
          strokeWidth={stroke}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="hsl(var(--primary))"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: dashOffset }}
          transition={{ duration: 0.6, ease: 'easeOut' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="font-mono text-lg font-semibold tracking-tight text-foreground tabular-nums">
          {percent === null ? '—' : `${Math.round(safePct)}%`}
        </span>
        <span className="text-[10px] font-medium text-muted-foreground">
          {sublabel}
        </span>
      </div>
    </div>
  );
}

/**
 * Phase 5.3.1 — ORANGE SIGNATURE Visual Prototype
 * Live Supabase data only (zero mocks). Mounted at /dashboard-signature for review
 * alongside the current /dashboard before promotion.
 */
export function DashboardSignaturePage() {
  const { user, profile, settings } = useAuth();
  const timezone = settings?.timezone ?? 'Africa/Cairo';
  const weekStartsOn = settings?.week_starts_on ?? 'saturday';

  const [goals, setGoals] = React.useState<GoalRow[]>([]);
  const [milestones, setMilestones] = React.useState<MilestoneRow[]>([]);
  const [tasks, setTasks] = React.useState<TaskRow[]>([]);
  const [timeEntries, setTimeEntries] = React.useState<TimeEntryRow[]>([]);
  const [habits, setHabits] = React.useState<HabitRow[]>([]);
  const [habitLogs, setHabitLogs] = React.useState<HabitLogRow[]>([]);
  const [learningEntries, setLearningEntries] = React.useState<LearningEntryWithTags[]>([]);
  const [activeTimer, setActiveTimer] = React.useState<TimeEntryRow | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [busyTaskId, setBusyTaskId] = React.useState<string | null>(null);
  const [busyHabitId, setBusyHabitId] = React.useState<string | null>(null);

  const [taskModalOpen, setTaskModalOpen] = React.useState(false);
  const [goalModalOpen, setGoalModalOpen] = React.useState(false);
  const [learningModalOpen, setLearningModalOpen] = React.useState(false);

  const todayIso = React.useMemo(() => getTodayInTimezone(timezone), [timezone]);
  const weekStartIso = React.useMemo(
    () => getWeekStartDateString(todayIso, weekStartsOn),
    [todayIso, weekStartsOn]
  );
  const weekEndIso = React.useMemo(() => addDaysToDateString(weekStartIso, 6), [weekStartIso]);
  const next14Iso = React.useMemo(() => addDaysToDateString(todayIso, 14), [todayIso]);

  const focusYear = profile?.year_focus ?? 2027;
  const calendarElapsed = calculateCalendarYearProgress(focusYear, new Date());
  const greeting = React.useMemo(() => getGreeting(timezone), [timezone]);

  const displayName =
    profile?.display_name ||
    (typeof user?.user_metadata?.display_name === 'string'
      ? user.user_metadata.display_name
      : 'Operator');

  const loadData = React.useCallback(async () => {
    try {
      const [g, m, t, te, timer, h, hl, le] = await Promise.all([
        listGoals(),
        listAllMilestones(),
        listTasks(),
        listTimeEntries({ fromDate: weekStartIso }),
        getActiveTimer(),
        listHabits(),
        listHabitLogs(),
        listLearningEntries(),
      ]);
      setGoals(g);
      setMilestones(m);
      setTasks(t);
      setTimeEntries(te);
      setActiveTimer(timer);
      setHabits(h);
      setHabitLogs(hl);
      setLearningEntries(le.filter((entry) => !entry.archived_at));
    } catch (err) {
      toast.error('Failed to load Command Center data', {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setLoading(false);
    }
  }, [weekStartIso]);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  const milestonesByGoal = React.useMemo(() => {
    const map = new Map<string, MilestoneRow[]>();
    for (const m of milestones) {
      const arr = map.get(m.goal_id) ?? [];
      arr.push(m);
      map.set(m.goal_id, arr);
    }
    return map;
  }, [milestones]);

  const activeGoals = React.useMemo(
    () => goals.filter((g) => g.status !== 'archived'),
    [goals]
  );

  const todayTasks = React.useMemo(
    () =>
      tasks
        .filter(
          (t) =>
            t.status !== 'cancelled' &&
            (t.due_date === todayIso || isTaskOverdue(t, todayIso))
        )
        .sort((a, b) => {
          const aDone = a.status === 'completed' ? 1 : 0;
          const bDone = b.status === 'completed' ? 1 : 0;
          if (aDone !== bDone) return aDone - bDone;
          const aOver = isTaskOverdue(a, todayIso) ? 0 : 1;
          const bOver = isTaskOverdue(b, todayIso) ? 0 : 1;
          return aOver - bOver;
        }),
    [tasks, todayIso]
  );
  const todayRate = React.useMemo(
    () => calculateTaskCompletionRate(todayTasks),
    [todayTasks]
  );

  const habitLogsByHabit = React.useMemo(() => {
    const map = new Map<string, HabitLogRow[]>();
    for (const log of habitLogs) {
      const arr = map.get(log.habit_id) ?? [];
      arr.push(log);
      map.set(log.habit_id, arr);
    }
    return map;
  }, [habitLogs]);

  const habitOverview = React.useMemo(
    () => calculateDailyHabitsOverview(habits, habitLogsByHabit, todayIso),
    [habits, habitLogsByHabit, todayIso]
  );

  const todayHabitsWithStats = React.useMemo(
    () =>
      habits
        .filter((h) => !h.archived_at && isHabitScheduledOnDate(h, todayIso))
        .map((habit) => ({
          habit,
          stats: calculateHabitStats(
            habit,
            habitLogsByHabit.get(habit.id) ?? [],
            todayIso,
            weekStartsOn
          ),
        }))
        .sort(
          (a, b) =>
            Number(a.stats.completedToday) - Number(b.stats.completedToday) ||
            b.stats.currentStreak - a.stats.currentStreak
        ),
    [habits, habitLogsByHabit, todayIso, weekStartsOn]
  );

  // Composite real daily execution progress (only when tasks or habits exist today)
  const dailyCompositePct = React.useMemo(() => {
    const total = todayRate.total + habitOverview.scheduledCount;
    if (total === 0) return null;
    const done = todayRate.completed + habitOverview.completedCount;
    return Math.round((done / total) * 100);
  }, [todayRate, habitOverview]);

  const weeklyLearningMinutes = React.useMemo(
    () =>
      learningEntries
        .filter((e) => e.entry_date >= weekStartIso && e.entry_date <= weekEndIso)
        .reduce((acc, e) => acc + (e.duration_minutes || 0), 0),
    [learningEntries, weekStartIso, weekEndIso]
  );

  const focusedTodayMinutes = React.useMemo(() => {
    const exec = timeEntries
      .filter((e) => e.entry_date === todayIso)
      .reduce((acc, e) => acc + Math.max(0, e.duration_minutes ?? 0), 0);
    const learn = learningEntries
      .filter((e) => e.entry_date === todayIso)
      .reduce((acc, e) => acc + Math.max(0, e.duration_minutes ?? 0), 0);
    return { exec, learn, total: exec + learn };
  }, [timeEntries, learningEntries, todayIso]);

  const upcomingDeadlines = React.useMemo(() => {
    const items: { id: string; title: string; date: string; kind: 'Goal' | 'Task' }[] = [];
    for (const g of activeGoals) {
      if (g.status !== 'completed' && g.deadline >= todayIso && g.deadline <= next14Iso) {
        items.push({ id: `g-${g.id}`, title: g.title, date: g.deadline, kind: 'Goal' });
      }
    }
    for (const t of tasks) {
      if (
        t.status !== 'completed' &&
        t.status !== 'cancelled' &&
        t.due_date &&
        t.due_date >= todayIso &&
        t.due_date <= next14Iso
      ) {
        items.push({ id: `t-${t.id}`, title: t.title, date: t.due_date, kind: 'Task' });
      }
    }
    return items.sort((a, b) => a.date.localeCompare(b.date)).slice(0, 5);
  }, [activeGoals, tasks, todayIso, next14Iso]);

  const handleToggleTask = async (task: TaskRow) => {
    setBusyTaskId(task.id);
    try {
      await setTaskStatus(task.id, task.status === 'completed' ? 'planned' : 'completed');
      await loadData();
    } catch (err) {
      toast.error('Could not update task', {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setBusyTaskId(null);
    }
  };

  const handleToggleHabit = async (habit: HabitRow, completedToday: boolean) => {
    setBusyHabitId(habit.id);
    try {
      if (completedToday) {
        await undoHabitCompletionForDate(habit.id, todayIso);
      } else {
        await completeHabitForDate(habit.id, todayIso);
      }
      await loadData();
    } catch (err) {
      toast.error('Could not update habit', {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setBusyHabitId(null);
    }
  };

  return (
    <div className="space-y-5 pb-6">
      {/* 1. Compact Hero + Integrated Daily KPI Summary */}
      <section className="rounded-xl border border-border bg-card p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-muted-foreground">
              <span>{formatLongDate(todayIso)}</span>
              <span className="text-border">•</span>
              <span className="font-medium text-primary">
                {focusYear} · {calendarElapsed.toFixed(1)}% elapsed
              </span>
            </div>

            <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
              {greeting}, <span className="text-primary">{displayName}</span>
            </h1>

            <p className="text-xs text-muted-foreground sm:text-sm">
              {loading
                ? 'Loading your daily briefing…'
                : `${Math.max(0, todayRate.total - todayRate.completed)} tasks and ${habitOverview.remainingCount} habits remaining today · ${formatMinutes(focusedTodayMinutes.total)} logged`}
            </p>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button size="sm" onClick={() => setTaskModalOpen(true)}>
                <Plus className="h-4 w-4" />
                New task
              </Button>
              <Button size="sm" variant="outline" onClick={() => setLearningModalOpen(true)}>
                <BookOpen className="h-4 w-4" />
                Log learning
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setGoalModalOpen(true)}>
                <Target className="h-4 w-4" />
                New goal
              </Button>
            </div>
          </div>

          {/* Cohesive Ring + Compact Stats */}
          <div className="flex flex-wrap items-center gap-5 border-t border-border pt-4 lg:border-s lg:border-t-0 lg:ps-6 lg:pt-0">
            <DailyProgressRing
              percent={loading ? null : dailyCompositePct}
              label="Daily execution completion ring"
              sublabel="Today"
            />
            <div className="grid grid-cols-3 gap-x-5 gap-y-2 text-xs lg:grid-cols-1 lg:gap-y-2.5">
              <div>
                <div className="text-[11px] text-muted-foreground">Tasks</div>
                <div className="font-mono text-sm font-semibold text-foreground tabular-nums">
                  {todayRate.total === 0 ? '—' : `${todayRate.completed}/${todayRate.total}`}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-muted-foreground">Habits</div>
                <div className="font-mono text-sm font-semibold text-foreground tabular-nums">
                  {habitOverview.scheduledCount === 0
                    ? '—'
                    : `${habitOverview.completedCount}/${habitOverview.scheduledCount}`}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-muted-foreground">Focused</div>
                <div className="font-mono text-sm font-semibold text-primary tabular-nums">
                  {formatMinutes(focusedTodayMinutes.total)}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Main Dashboard Grid: Left (Focus + Schedule) | Right (Priority Workspace) */}
      <section className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-4">
          {/* Focus Instrument */}
          <div className="rounded-xl border border-border bg-card p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            <div className="flex items-center justify-between gap-2">
              <h2 className="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
                <Timer className="h-4 w-4 text-primary" />
                Focus Timer
              </h2>
              {activeTimer ? (
                <Badge tone="accent" className="font-mono">
                  Live
                </Badge>
              ) : (
                <Badge tone="outline" className="font-mono">
                  Standby
                </Badge>
              )}
            </div>

            {activeTimer ? (
              <div className="mt-4 space-y-3">
                <LiveTimerBadge startedAt={activeTimer.started_at} />
                <p className="truncate text-xs font-medium text-foreground">
                  {tasks.find((t) => t.id === activeTimer.task_id)?.title ??
                    'Active focus session'}
                </p>
                <Button asChild size="sm" variant="outline" className="w-full">
                  <Link to="/tasks">Manage active timer</Link>
                </Button>
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                <div className="font-mono text-2xl font-semibold tracking-tight text-foreground tabular-nums">
                  {formatMinutes(focusedTodayMinutes.total)}
                </div>
                <p className="text-xs text-muted-foreground">
                  {formatMinutes(focusedTodayMinutes.exec)} tracked ·{' '}
                  {formatMinutes(focusedTodayMinutes.learn)} learning today
                </p>
                <Button asChild size="sm" variant="outline" className="w-full">
                  <Link to="/tasks">
                    Start focus session
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </Button>
              </div>
            )}
          </div>

          {/* Upcoming Schedule */}
          <div className="rounded-xl border border-border bg-card p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
            <div className="mb-3.5 flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold text-foreground">
                Upcoming (14d)
              </h2>
              <Link
                to="/calendar"
                className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-primary"
              >
                <CalendarDays className="h-3.5 w-3.5" />
                Calendar
              </Link>
            </div>

            {upcomingDeadlines.length === 0 ? (
              <p className="py-2 text-xs text-muted-foreground">
                No deadlines scheduled in the next 14 days.
              </p>
            ) : (
              <div className="space-y-3 border-s border-border ps-3.5">
                {upcomingDeadlines.map((item) => {
                  const days = diffDateStrings(todayIso, item.date);
                  const urgent = days <= 2;
                  return (
                    <div key={item.id} className="relative space-y-0.5">
                      <span
                        className={cn(
                          'absolute -start-[18.5px] top-1.5 h-2 w-2 rounded-full',
                          urgent ? 'bg-primary' : 'bg-muted-text'
                        )}
                      />
                      <div className="truncate text-xs font-medium text-foreground">
                        {item.title}
                      </div>
                      <div className="flex items-center gap-1.5 font-mono text-[10px] text-muted-foreground tabular-nums">
                        <span className={cn(urgent && 'font-medium text-primary')}>
                          {days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : `In ${days}d`}
                        </span>
                        <span>·</span>
                        <span>{item.kind}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right: Priority Workspace */}
        <div className="rounded-xl border border-border bg-card p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)] lg:col-span-8">
          <div className="mb-3 flex items-center justify-between gap-2 border-b border-border pb-3">
            <div>
              <h2 className="text-sm font-semibold text-foreground">
                Priority Workspace
              </h2>
              <p className="text-xs text-muted-foreground">
                Today&apos;s due tasks and overdue items
              </p>
            </div>
            <Link
              to="/tasks"
              className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-primary"
            >
              Full queue
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="space-y-2">
              {[1, 2, 3, 4].map((n) => (
                <Skeleton key={n} className="h-11 w-full rounded-lg" />
              ))}
            </div>
          ) : todayTasks.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border bg-background/60 px-4 py-8 text-center">
              <p className="text-sm font-medium text-foreground">Clear runway for today</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Add a priority task to anchor your execution.
              </p>
              <Button size="sm" className="mt-3.5" onClick={() => setTaskModalOpen(true)}>
                <Plus className="h-4 w-4" />
                Add task
              </Button>
            </div>
          ) : (
            <div className="divide-y divide-border/80">
              {todayTasks.slice(0, 8).map((task) => {
                const done = task.status === 'completed';
                const overdue = isTaskOverdue(task, todayIso);
                return (
                  <div
                    key={task.id}
                    className={cn(
                      'group -mx-2 flex items-center justify-between gap-3 rounded-lg px-2 py-2.5 transition-colors hover:bg-surface-elevated/70',
                      done && 'opacity-55'
                    )}
                  >
                    <button
                      type="button"
                      disabled={busyTaskId === task.id}
                      onClick={() => void handleToggleTask(task)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-start disabled:opacity-50"
                    >
                      {done ? (
                        <CheckCircle2 className="h-[18px] w-[18px] shrink-0 text-success" />
                      ) : (
                        <Circle className="h-[18px] w-[18px] shrink-0 text-muted-foreground transition-colors group-hover:text-primary" />
                      )}
                      <div className="min-w-0 flex-1">
                        <div
                          className={cn(
                            'truncate text-sm font-medium',
                            done
                              ? 'text-muted-foreground line-through'
                              : 'text-foreground'
                          )}
                        >
                          {task.title}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          {GOAL_CATEGORY_LABELS[task.category]}
                        </div>
                      </div>
                    </button>

                    <div className="flex shrink-0 items-center gap-2">
                      {overdue ? <Badge tone="danger">Overdue</Badge> : null}
                      <Badge
                        tone={
                          task.priority === 'critical' || task.priority === 'high'
                            ? 'accent'
                            : 'neutral'
                        }
                      >
                        {PRIORITY_LABELS[task.priority]}
                      </Badge>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* 3. Balanced Two-Column Row: Active Goals | Today's Habits */}
      <section className="grid gap-5 md:grid-cols-2">
        <div className="rounded-xl border border-border bg-card p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <div className="mb-3 flex items-center justify-between gap-2 border-b border-border pb-3">
            <h2 className="text-sm font-semibold text-foreground">
              Active Goals ({activeGoals.length})
            </h2>
            <Link
              to="/goals"
              className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-primary"
            >
              Manage
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {activeGoals.length === 0 ? (
            <p className="py-4 text-xs text-muted-foreground">
              No active goals yet. Create one to start tracking progress.
            </p>
          ) : (
            <div className="divide-y divide-border/80">
              {activeGoals.slice(0, 5).map((goal) => {
                const gm = milestonesByGoal.get(goal.id) ?? [];
                const progress = calculateGoalProgress(goal, gm);
                return (
                  <Link
                    key={goal.id}
                    to="/goals"
                    className="group -mx-2 block space-y-2 rounded-lg px-2 py-2.5 transition-colors hover:bg-surface-elevated/70"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="truncate text-sm font-medium text-foreground transition-colors group-hover:text-primary">
                          {goal.title}
                        </span>
                        <span className="hidden shrink-0 text-[11px] text-muted-foreground sm:inline">
                          {GOAL_HORIZON_LABELS[goal.horizon]}
                        </span>
                      </div>
                      <span className="shrink-0 font-mono text-xs font-semibold text-foreground tabular-nums">
                        {progress.percent === null ? '—' : `${progress.percent}%`}
                      </span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-elevated">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{
                          width: `${progress.percent === null ? 0 : Math.min(100, progress.percent)}%`,
                        }}
                        transition={{ duration: 0.5, ease: 'easeOut' }}
                        className="h-full rounded-full bg-primary"
                      />
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-border bg-card p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
          <div className="mb-3 flex items-center justify-between gap-2 border-b border-border pb-3">
            <h2 className="text-sm font-semibold text-foreground">
              Today&apos;s Habits
            </h2>
            <Link
              to="/habits"
              className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-primary"
            >
              All habits
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {todayHabitsWithStats.length === 0 ? (
            <p className="py-4 text-xs text-muted-foreground">
              No habits scheduled for today.
            </p>
          ) : (
            <div className="divide-y divide-border/80">
              {todayHabitsWithStats.slice(0, 5).map(({ habit, stats }) => (
                <div
                  key={habit.id}
                  className="-mx-2 flex items-center justify-between gap-3 rounded-lg px-2 py-2.5 text-xs transition-colors hover:bg-surface-elevated/70"
                >
                  <button
                    type="button"
                    disabled={busyHabitId === habit.id}
                    onClick={() => void handleToggleHabit(habit, stats.completedToday)}
                    className="flex min-w-0 flex-1 items-center gap-2.5 text-start disabled:opacity-50"
                  >
                    {stats.completedToday ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />
                    ) : (
                      <Circle className="h-4 w-4 shrink-0 text-muted-foreground" />
                    )}
                    <span
                      className={cn(
                        'truncate text-sm',
                        stats.completedToday
                          ? 'text-muted-foreground line-through'
                          : 'font-medium text-foreground'
                      )}
                    >
                      {habit.name}
                    </span>
                  </button>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-border bg-background px-2 py-0.5 font-mono text-[10px] font-medium text-foreground tabular-nums">
                    <Flame className="h-3 w-3 text-primary" />
                    {stats.currentStreak}
                    {stats.streakUnit === 'weeks' ? 'w' : 'd'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 4. Clearly Separated Recent Learning Section */}
      <section className="rounded-xl border border-border bg-card p-5 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
          <div className="flex items-center gap-2.5">
            <h2 className="text-sm font-semibold text-foreground">
              Recent Learning
            </h2>
            <Badge tone="accent" className="font-mono">
              {formatMinutes(weeklyLearningMinutes)} / wk
            </Badge>
          </div>
          <Link
            to="/learning"
            className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-primary"
          >
            Open journal
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {learningEntries.length === 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-3 py-2 text-xs text-muted-foreground">
            <span>No learning sessions logged yet.</span>
            <Button size="sm" variant="outline" onClick={() => setLearningModalOpen(true)}>
              <Plus className="h-4 w-4" />
              Log session
            </Button>
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {learningEntries.slice(0, 6).map((entry) => (
              <div
                key={entry.id}
                className="flex flex-col justify-between gap-2 rounded-lg border border-border bg-background/60 p-3.5 text-xs transition-colors hover:border-border/80 hover:bg-surface-elevated/40"
              >
                <div className="min-w-0 space-y-1">
                  <div className="truncate text-sm font-medium text-foreground">
                    {entry.title}
                  </div>
                  <div className="text-[11px] text-muted-foreground">
                    {entry.category ? GOAL_CATEGORY_LABELS[entry.category] : 'General'}
                  </div>
                </div>
                <div className="flex items-center justify-between font-mono text-[10px] text-muted-foreground tabular-nums">
                  <span>{entry.entry_date}</span>
                  {entry.duration_minutes > 0 ? (
                    <span className="inline-flex items-center gap-1 font-medium text-foreground">
                      <Clock className="h-3 w-3 text-primary" />
                      {formatMinutes(entry.duration_minutes)}
                    </span>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <TaskFormModal
        open={taskModalOpen}
        onOpenChange={setTaskModalOpen}
        editingTask={null}
        goals={goals}
        onSaved={loadData}
      />
      <GoalFormModal
        open={goalModalOpen}
        onOpenChange={setGoalModalOpen}
        editingGoal={null}
        allGoals={goals}
        onSaved={loadData}
      />
      <LearningEntryFormModal
        open={learningModalOpen}
        onOpenChange={setLearningModalOpen}
        editingEntry={null}
        goals={goals}
        todayIso={todayIso}
        onSaved={loadData}
      />
    </div>
  );
}
