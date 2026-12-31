import * as React from 'react';
import { Link } from 'react-router-dom';
import {
  Target,
  CheckSquare,
  Repeat,
  CalendarClock,
  CalendarDays,
  Plus,
  CheckCircle2,
  Circle,
  ArrowRight,
  BookOpen,
  Flame,
  Clock,
  AlertTriangle,
} from 'lucide-react';
import { toast } from 'sonner';
import { MetricTile } from '@/components/shared/MetricTile';
import { EmptyState } from '@/components/shared/EmptyState';
import { Button } from '@/components/ui/button';
import { Panel, PanelBody, PanelHeader, PanelTitle } from '@/components/ui/panel';
import { Badge } from '@/components/ui/badge';
import { ProgressBar } from '@/components/ui/form-fields';
import { Skeleton } from '@/components/ui/skeleton';
import {
  GOAL_CATEGORY_LABELS,
  GOAL_HORIZON_LABELS,
  PRIORITY_LABELS,
} from '@/lib/constants';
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
    const hourStr = new Intl.DateTimeFormat('en-US', {
      hour: 'numeric',
      hour12: false,
      timeZone: timezone,
    }).format(new Date());
    const hour = Number(hourStr);
    if (hour >= 5 && hour < 12) return 'Good morning';
    if (hour >= 12 && hour < 18) return 'Good afternoon';
    return 'Good evening';
  } catch {
    return 'Welcome back';
  }
}

export function DashboardPage() {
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
  const [busyHabitId, setBusyHabitId] = React.useState<string | null>(null);
  const [busyTaskId, setBusyTaskId] = React.useState<string | null>(null);

  const [taskModalOpen, setTaskModalOpen] = React.useState(false);
  const [goalModalOpen, setGoalModalOpen] = React.useState(false);
  const [learningModalOpen, setLearningModalOpen] = React.useState(false);

  const todayIso = React.useMemo(() => getTodayInTimezone(timezone), [timezone]);
  const weekStartIso = React.useMemo(
    () => getWeekStartDateString(todayIso, weekStartsOn),
    [todayIso, weekStartsOn]
  );
  const weekEndIso = React.useMemo(
    () => addDaysToDateString(weekStartIso, 6),
    [weekStartIso]
  );
  const next14Iso = React.useMemo(
    () => addDaysToDateString(todayIso, 14),
    [todayIso]
  );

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
      toast.error('Failed to load dashboard data', {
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
  const yearlyGoals = React.useMemo(
    () => activeGoals.filter((g) => g.horizon === 'yearly'),
    [activeGoals]
  );
  const measurableYearly = React.useMemo(
    () =>
      yearlyGoals
        .map((g) => calculateGoalProgress(g, milestonesByGoal.get(g.id) ?? []).percent)
        .filter((p): p is number => p !== null),
    [yearlyGoals, milestonesByGoal]
  );
  const avgYearlyGoalPct =
    measurableYearly.length > 0
      ? Math.round(
          (measurableYearly.reduce((a, b) => a + b, 0) / measurableYearly.length) * 10
        ) / 10
      : null;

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
  const overdueCount = React.useMemo(
    () => todayTasks.filter((t) => isTaskOverdue(t, todayIso)).length,
    [todayTasks, todayIso]
  );
  const remainingTasksCount = Math.max(0, todayRate.total - todayRate.completed);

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
    return items.sort((a, b) => a.date.localeCompare(b.date)).slice(0, 6);
  }, [activeGoals, tasks, todayIso, next14Iso]);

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

  const topStreak = React.useMemo(() => {
    let best: { name: string; count: number; unit: 'days' | 'weeks' } | null = null;
    for (const h of habits) {
      if (h.archived_at) continue;
      const stats = calculateHabitStats(
        h,
        habitLogsByHabit.get(h.id) ?? [],
        todayIso,
        weekStartsOn
      );
      if (stats.currentStreak > 0 && (!best || stats.currentStreak > best.count)) {
        best = { name: h.name, count: stats.currentStreak, unit: stats.streakUnit };
      }
    }
    return best;
  }, [habits, habitLogsByHabit, todayIso, weekStartsOn]);

  const weeklyLearningSummary = React.useMemo(() => {
    const weekItems = learningEntries.filter(
      (e) => e.entry_date >= weekStartIso && e.entry_date <= weekEndIso
    );
    const weekMinutes = weekItems.reduce((acc, e) => acc + (e.duration_minutes || 0), 0);
    return { count: weekItems.length, minutes: weekMinutes };
  }, [learningEntries, weekStartIso, weekEndIso]);

  const focusedTimeSummary = React.useMemo(() => {
    const execToday = timeEntries
      .filter((e) => e.entry_date === todayIso)
      .reduce((acc, e) => acc + Math.max(0, e.duration_minutes ?? 0), 0);
    const execWeek = timeEntries
      .filter((e) => e.entry_date >= weekStartIso && e.entry_date <= weekEndIso)
      .reduce((acc, e) => acc + Math.max(0, e.duration_minutes ?? 0), 0);
    const learnToday = learningEntries
      .filter((e) => e.entry_date === todayIso)
      .reduce((acc, e) => acc + Math.max(0, e.duration_minutes ?? 0), 0);
    const totalToday = execToday + learnToday;
    const totalWeek = execWeek + weeklyLearningSummary.minutes;
    return { execToday, learnToday, totalToday, totalWeek };
  }, [timeEntries, learningEntries, todayIso, weekStartIso, weekEndIso, weeklyLearningSummary.minutes]);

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

  const formatDueLabel = (dateIso: string): string => {
    const days = diffDateStrings(todayIso, dateIso);
    if (days === 0) return 'Today';
    if (days === 1) return 'Tomorrow';
    return `In ${days}d`;
  };

  return (
    <div className="space-y-6">
      {/* 1. Editorial Welcome Header */}
      <section className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-5 sm:p-6 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0 space-y-2">
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-muted-foreground">
            <span>{formatLongDate(todayIso)}</span>
            <span className="text-border">•</span>
            <span className="inline-flex items-center gap-1 text-primary">
              <CalendarClock className="h-3 w-3" />
              {focusYear} · {calendarElapsed.toFixed(1)}% elapsed
            </span>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            {greeting}, <span className="text-primary">{displayName}</span>
          </h1>
          <p className="text-xs text-muted-foreground sm:text-[13px]">
            {loading
              ? 'Loading your daily briefing...'
              : `${remainingTasksCount} task${remainingTasksCount === 1 ? '' : 's'} remaining · ${habitOverview.remainingCount} habit${habitOverview.remainingCount === 1 ? '' : 's'} left · ${formatMinutes(focusedTimeSummary.totalWeek)} focused this week`}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Button size="sm" variant="outline" onClick={() => setLearningModalOpen(true)}>
            <BookOpen className="h-4 w-4" />
            Log learning
          </Button>
          <Button size="sm" variant="outline" onClick={() => setGoalModalOpen(true)}>
            <Target className="h-4 w-4" />
            New goal
          </Button>
          <Button size="sm" onClick={() => setTaskModalOpen(true)}>
            <Plus className="h-4 w-4" />
            New task
          </Button>
        </div>
      </section>

      {/* Active Focus Timer Banner */}
      {activeTimer ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/35 bg-primary/10 px-4 py-3 text-xs">
          <span className="flex flex-wrap items-center gap-2.5">
            <LiveTimerBadge startedAt={activeTimer.started_at} />
            <span className="font-medium text-foreground">
              {tasks.find((t) => t.id === activeTimer.task_id)?.title ??
                'Active focus session'}
            </span>
            <span className="font-mono text-[11px] text-muted-foreground">
              started {new Date(activeTimer.started_at).toLocaleTimeString()}
            </span>
          </span>
          <Button asChild size="sm" variant="outline">
            <Link to="/tasks">Manage timer</Link>
          </Button>
        </div>
      ) : null}

      {/* 2. Daily Overview KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricTile
          label="Active Goals"
          value={String(activeGoals.length)}
          hint={
            avgYearlyGoalPct === null
              ? `${yearlyGoals.length} yearly goal${yearlyGoals.length === 1 ? '' : 's'}`
              : `Yearly avg: ${avgYearlyGoalPct}%`
          }
          icon={Target}
          tone="accent"
          loading={loading}
        />
        <MetricTile
          label="Tasks Completed"
          value={todayRate.total === 0 ? '—' : `${todayRate.completed}/${todayRate.total}`}
          hint={
            overdueCount > 0
              ? `${overdueCount} overdue today`
              : todayRate.percent === null
                ? 'No tasks due today'
                : `${todayRate.percent}% completion rate`
          }
          icon={CheckSquare}
          tone={overdueCount > 0 ? 'danger' : 'success'}
          loading={loading}
        />
        <MetricTile
          label="Focused Time (Today)"
          value={formatMinutes(focusedTimeSummary.totalToday)}
          hint={`${formatMinutes(focusedTimeSummary.execToday)} exec · ${formatMinutes(focusedTimeSummary.learnToday)} learn`}
          icon={Clock}
          tone="default"
          loading={loading}
        />
        <MetricTile
          label="Habit Consistency"
          value={
            habitOverview.scheduledCount === 0
              ? '—'
              : `${habitOverview.completedCount}/${habitOverview.scheduledCount}`
          }
          hint={
            habitOverview.percent === null
              ? 'No habits scheduled today'
              : `${habitOverview.percent}% today${topStreak ? ` · Top ${topStreak.count}${topStreak.unit === 'weeks' ? 'w' : 'd'}` : ''}`
          }
          icon={Repeat}
          tone="warning"
          loading={loading}
        />
      </div>

      {/* 3. Today's Focus (Hero Grid) */}
      <div className="grid gap-5 xl:grid-cols-12">
        <Panel className="xl:col-span-7">
          <PanelHeader className="flex-row items-center justify-between gap-2 space-y-0 pb-3">
            <div className="space-y-0.5">
              <PanelTitle className="text-base font-semibold">
                Today&apos;s Focus
              </PanelTitle>
              <p className="text-xs text-muted-foreground">
                Priority execution queue &amp; overdue items
              </p>
            </div>
            <div className="flex items-center gap-2">
              {overdueCount > 0 ? (
                <Badge tone="danger" className="gap-1 font-mono">
                  <AlertTriangle className="h-3 w-3" />
                  {overdueCount}
                </Badge>
              ) : null}
              <Button asChild variant="ghost" size="sm">
                <Link to="/tasks">
                  View all
                  <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
                </Link>
              </Button>
            </div>
          </PanelHeader>
          <PanelBody className="space-y-3">
            {todayRate.total > 0 ? (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between font-mono text-[11px] text-muted-foreground tabular-nums">
                  <span>
                    {todayRate.completed} of {todayRate.total} completed
                  </span>
                  <span>{todayRate.percent === null ? '—' : `${todayRate.percent}%`}</span>
                </div>
                <ProgressBar value={todayRate.percent} className="h-1.5" />
              </div>
            ) : null}

            {loading ? (
              <div className="space-y-2">
                {[1, 2, 3].map((n) => (
                  <Skeleton key={n} className="h-11 w-full rounded-lg" />
                ))}
              </div>
            ) : todayTasks.length === 0 ? (
              <EmptyState
                icon={CheckSquare}
                title="Clear focus queue"
                description="Add tasks due today to anchor your execution."
                action={
                  <Button size="sm" onClick={() => setTaskModalOpen(true)}>
                    <Plus className="h-4 w-4" />
                    Add task
                  </Button>
                }
              />
            ) : (
              <div className="divide-y divide-border overflow-hidden rounded-lg border border-border">
                {todayTasks.slice(0, 7).map((t) => {
                  const overdue = isTaskOverdue(t, todayIso);
                  const done = t.status === 'completed';
                  return (
                    <div
                      key={t.id}
                      className={cn(
                        'flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs transition-colors hover:bg-surface-elevated/60',
                        done && 'opacity-65'
                      )}
                    >
                      <button
                        type="button"
                        disabled={busyTaskId === t.id}
                        onClick={() => void handleToggleTask(t)}
                        className="flex min-w-0 flex-1 items-center gap-2.5 text-start disabled:opacity-50"
                      >
                        {done ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />
                        ) : (
                          <Circle className="h-4 w-4 shrink-0 text-muted-foreground" />
                        )}
                        <div className="min-w-0 flex-1">
                          <div
                            className={cn(
                              'truncate font-medium',
                              done
                                ? 'text-muted-foreground line-through'
                                : 'text-foreground'
                            )}
                          >
                            {t.title}
                          </div>
                          <div className="truncate text-[10px] text-muted-foreground">
                            {GOAL_CATEGORY_LABELS[t.category]}
                          </div>
                        </div>
                      </button>
                      <div className="flex shrink-0 items-center gap-1.5">
                        {overdue ? <Badge tone="danger">Overdue</Badge> : null}
                        <Badge
                          tone={
                            t.priority === 'critical' || t.priority === 'high'
                              ? 'accent'
                              : 'neutral'
                          }
                        >
                          {PRIORITY_LABELS[t.priority]}
                        </Badge>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </PanelBody>
        </Panel>

        {/* 6. Activity & Schedule */}
        <Panel className="xl:col-span-5">
          <PanelHeader className="flex-row items-center justify-between gap-2 space-y-0 pb-3">
            <div className="space-y-0.5">
              <PanelTitle className="text-base font-semibold">
                Upcoming Schedule (14d)
              </PanelTitle>
              <p className="text-xs text-muted-foreground">
                Deadlines &amp; milestones ahead
              </p>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link to="/calendar">
                <CalendarDays className="h-3.5 w-3.5" />
                Calendar
              </Link>
            </Button>
          </PanelHeader>
          <PanelBody>
            {loading ? (
              <div className="space-y-2">
                {[1, 2, 3].map((n) => (
                  <Skeleton key={n} className="h-12 w-full rounded-lg" />
                ))}
              </div>
            ) : upcomingDeadlines.length === 0 ? (
              <EmptyState
                icon={CalendarDays}
                title="No upcoming deadlines"
                description="Nothing due in the next 14 days."
              />
            ) : (
              <div className="space-y-2">
                {upcomingDeadlines.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-border/80 bg-surface-elevated/40 px-3 py-2.5 text-xs transition-colors hover:border-border"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-medium text-foreground">
                        {item.title}
                      </div>
                      <div className="mt-0.5 flex items-center gap-2 font-mono text-[10px] text-muted-foreground tabular-nums">
                        <span>{item.date}</span>
                        <span>•</span>
                        <span
                          className={cn(
                            diffDateStrings(todayIso, item.date) <= 2 && 'text-primary'
                          )}
                        >
                          {formatDueLabel(item.date)}
                        </span>
                      </div>
                    </div>
                    <Badge tone={item.kind === 'Goal' ? 'accent' : 'outline'}>
                      {item.kind}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </PanelBody>
        </Panel>
      </div>

      {/* 4. Goals Overview */}
      <Panel>
        <PanelHeader className="flex-row items-center justify-between gap-2 space-y-0 pb-3">
          <div className="space-y-0.5">
            <PanelTitle className="text-base font-semibold">Goals Overview</PanelTitle>
            <p className="text-xs text-muted-foreground">
              Active targets &amp; milestone progress
            </p>
          </div>
          <Button asChild variant="ghost" size="sm">
            <Link to="/goals">
              Manage goals
              <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
            </Link>
          </Button>
        </PanelHeader>
        <PanelBody>
          {loading ? (
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((n) => (
                <Skeleton key={n} className="h-28 w-full rounded-lg" />
              ))}
            </div>
          ) : activeGoals.length === 0 ? (
            <EmptyState
              icon={Target}
              title="No active goals yet"
              description="Define measurable goals to track milestones and long-term progress here."
              action={
                <Button size="sm" onClick={() => setGoalModalOpen(true)}>
                  <Plus className="h-4 w-4" />
                  Create goal
                </Button>
              }
            />
          ) : (
            <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
              {activeGoals.slice(0, 6).map((goal) => {
                const gm = milestonesByGoal.get(goal.id) ?? [];
                const completedMilestones = gm.filter((m) => m.is_completed).length;
                const progress = calculateGoalProgress(goal, gm);
                return (
                  <Link
                    key={goal.id}
                    to="/goals"
                    className="group block space-y-2.5 rounded-lg border border-border/80 bg-surface-elevated/40 p-4 transition-colors hover:border-primary/40 hover:bg-surface-elevated/70"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Badge tone="outline">{GOAL_HORIZON_LABELS[goal.horizon]}</Badge>
                      <span className="font-mono text-xs font-semibold text-foreground tabular-nums">
                        {progress.percent === null ? '—' : `${progress.percent}%`}
                      </span>
                    </div>
                    <div className="space-y-0.5">
                      <div className="truncate text-sm font-semibold text-foreground group-hover:text-primary transition-colors">
                        {goal.title}
                      </div>
                      <div className="truncate text-[11px] text-muted-foreground">
                        {GOAL_CATEGORY_LABELS[goal.category]}
                      </div>
                    </div>
                    <ProgressBar value={progress.percent} />
                    <div className="flex items-center justify-between font-mono text-[10px] text-muted-foreground tabular-nums">
                      <span>
                        {gm.length > 0
                          ? `${completedMilestones}/${gm.length} milestones`
                          : progress.label}
                      </span>
                      <span>Due {goal.deadline}</span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </PanelBody>
      </Panel>

      {/* 5. Habits & Learning */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel>
          <PanelHeader className="flex-row items-center justify-between gap-2 space-y-0 pb-3">
            <div className="space-y-0.5">
              <PanelTitle className="text-base font-semibold">
                Today&apos;s Habits
              </PanelTitle>
              <p className="text-xs text-muted-foreground">
                One-click check-ins &amp; active streaks
              </p>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link to="/habits">
                Open habits
                <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
              </Link>
            </Button>
          </PanelHeader>
          <PanelBody className="space-y-3">
            {habitOverview.scheduledCount > 0 ? (
              <ProgressBar value={habitOverview.percent} className="h-1.5" />
            ) : null}
            {loading ? (
              <div className="space-y-2">
                {[1, 2, 3].map((n) => (
                  <Skeleton key={n} className="h-10 w-full rounded-lg" />
                ))}
              </div>
            ) : todayHabitsWithStats.length === 0 ? (
              <EmptyState
                icon={Repeat}
                title="No habits scheduled today"
                description="Create daily, weekday, or weekly-count habits to build consistency."
              />
            ) : (
              <div className="divide-y divide-border overflow-hidden rounded-lg border border-border">
                {todayHabitsWithStats.slice(0, 5).map(({ habit, stats }) => (
                  <div
                    key={habit.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs transition-colors hover:bg-surface-elevated/60"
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
                          'truncate',
                          stats.completedToday
                            ? 'text-muted-foreground line-through'
                            : 'font-medium text-foreground'
                        )}
                      >
                        {habit.name}
                      </span>
                    </button>
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-md border border-border bg-surface px-2 py-0.5 font-mono text-[10px] text-foreground tabular-nums">
                      <Flame className="h-3 w-3 text-warning" />
                      {stats.currentStreak}
                      {stats.streakUnit === 'weeks' ? 'w' : 'd'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </PanelBody>
        </Panel>

        <Panel>
          <PanelHeader className="flex-row items-center justify-between gap-2 space-y-0 pb-3">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2">
                <PanelTitle className="text-base font-semibold">
                  Recent Learning
                </PanelTitle>
                <Badge tone="accent" className="font-mono">
                  {formatMinutes(weeklyLearningSummary.minutes)} / wk
                </Badge>
              </div>
              <p className="text-xs text-muted-foreground">
                Latest journal entries &amp; logged time
              </p>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link to="/learning">
                Journal
                <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
              </Link>
            </Button>
          </PanelHeader>
          <PanelBody className="space-y-2">
            {loading ? (
              <div className="space-y-2">
                {[1, 2, 3].map((n) => (
                  <Skeleton key={n} className="h-12 w-full rounded-lg" />
                ))}
              </div>
            ) : learningEntries.length === 0 ? (
              <EmptyState
                icon={BookOpen}
                title="No learning sessions yet"
                description="Log what you learned today to track growth over time."
                action={
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setLearningModalOpen(true)}
                  >
                    <Plus className="h-4 w-4" />
                    Log session
                  </Button>
                }
              />
            ) : (
              learningEntries.slice(0, 4).map((entry) => (
                <div
                  key={entry.id}
                  className="flex items-center justify-between gap-3 rounded-lg border border-border/80 bg-surface-elevated/40 px-3.5 py-2.5 text-xs transition-colors hover:border-border"
                >
                  <div className="min-w-0">
                    <div className="truncate font-medium text-foreground">
                      {entry.title}
                    </div>
                    <div className="mt-0.5 text-[10px] text-muted-foreground">
                      {entry.category ? GOAL_CATEGORY_LABELS[entry.category] : 'General'} ·{' '}
                      <span className="font-mono">{entry.entry_date}</span>
                    </div>
                  </div>
                  {entry.duration_minutes > 0 ? (
                    <Badge tone="neutral" className="shrink-0 gap-1 font-mono">
                      <Clock className="h-3 w-3" />
                      {formatMinutes(entry.duration_minutes)}
                    </Badge>
                  ) : null}
                </div>
              ))
            )}
          </PanelBody>
        </Panel>
      </div>

      {/* Modals */}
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
