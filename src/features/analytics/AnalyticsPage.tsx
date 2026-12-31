import * as React from 'react';
import {
  CheckSquare,
  Clock,
  RefreshCw,
  Repeat,
  Target,
} from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/PageHeader';
import { MetricTile } from '@/components/shared/MetricTile';
import { Panel, PanelBody } from '@/components/ui/panel';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/features/auth/AuthContext';
import {
  computeCategoryTimeAnalytics,
  computeGoalTrajectories,
  computeHabitAnalyticsSummary,
  computePlannedVsActualAnalytics,
  computeTaskAnalytics,
  getAnalyticsPeriodRange,
  type AnalyticsTimeframe,
} from '@/lib/analytics';
import { getTodayInTimezone } from '@/lib/dates';
import { formatMinutes } from '@/lib/metrics';
import {
  listAllGoalProgressLogs,
  listAllMilestones,
  listGoals,
  type GoalRow,
  type MilestoneRow,
  type ProgressLogRow,
} from '@/lib/services/goalsService';
import {
  listTasks,
  listTaskTimeSummaries,
  listTimeEntries,
  type TaskRow,
  type TaskTimeSummaryRow,
  type TimeEntryRow,
} from '@/lib/services/tasksService';
import {
  listActiveLearningLogs,
  type LearningLogRow,
} from '@/lib/services/learningService';
import {
  listHabitLogs,
  listHabits,
  type HabitLogRow,
  type HabitRow,
} from '@/lib/services/habitsService';
import { TaskTrendsCard } from './components/TaskTrendsCard';
import { GoalTrajectoriesCard } from './components/GoalTrajectoriesCard';
import { CategoryTimeCard } from './components/CategoryTimeCard';
import { PlannedVsActualCard } from './components/PlannedVsActualCard';
import { HabitConsistencyCard } from './components/HabitConsistencyCard';
import { cn } from '@/lib/utils';

const TIMEFRAMES: { key: AnalyticsTimeframe; label: string }[] = [
  { key: 'daily', label: 'Daily' },
  { key: 'weekly', label: 'Weekly' },
  { key: 'monthly', label: 'Monthly' },
  { key: 'yearly', label: 'Yearly' },
];

export function AnalyticsPage() {
  const { profile, settings } = useAuth();
  const timezone = settings?.timezone ?? 'Africa/Cairo';
  const weekStartsOn = settings?.week_starts_on ?? 'saturday';
  const focusYear = profile?.year_focus ?? 2027;
  const todayIso = React.useMemo(() => getTodayInTimezone(timezone), [timezone]);

  const [timeframe, setTimeframe] = React.useState<AnalyticsTimeframe>('monthly');
  const [loading, setLoading] = React.useState(true);
  const [refreshing, setRefreshing] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const [goals, setGoals] = React.useState<GoalRow[]>([]);
  const [milestones, setMilestones] = React.useState<MilestoneRow[]>([]);
  const [progressLogs, setProgressLogs] = React.useState<ProgressLogRow[]>([]);
  const [tasks, setTasks] = React.useState<TaskRow[]>([]);
  const [timeSummaries, setTimeSummaries] = React.useState<TaskTimeSummaryRow[]>([]);
  const [timeEntries, setTimeEntries] = React.useState<TimeEntryRow[]>([]);
  const [learningLogs, setLearningLogs] = React.useState<LearningLogRow[]>([]);
  const [habits, setHabits] = React.useState<HabitRow[]>([]);
  const [habitLogs, setHabitLogs] = React.useState<HabitLogRow[]>([]);

  const loadData = React.useCallback(async (isRefresh = false) => {
    setError(null);
    if (isRefresh) setRefreshing(true);
    try {
      const yearStart = `${todayIso.slice(0, 4)}-01-01`;
      const [g, m, pl, t, ts, te, ll, h, hl] = await Promise.all([
        listGoals(),
        listAllMilestones(),
        listAllGoalProgressLogs(),
        listTasks(),
        listTaskTimeSummaries(),
        listTimeEntries({ fromDate: yearStart }),
        listActiveLearningLogs(),
        listHabits(),
        listHabitLogs(),
      ]);
      setGoals(g);
      setMilestones(m);
      setProgressLogs(pl);
      setTasks(t);
      setTimeSummaries(ts);
      setTimeEntries(te);
      setLearningLogs(ll);
      setHabits(h);
      setHabitLogs(hl);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to load analytics data';
      setError(msg);
      toast.error('Failed to load analytics', { description: msg });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [todayIso]);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  const range = React.useMemo(
    () => getAnalyticsPeriodRange(timeframe, todayIso, weekStartsOn),
    [timeframe, todayIso, weekStartsOn]
  );

  const taskStats = React.useMemo(
    () => computeTaskAnalytics(tasks, range, todayIso, timezone),
    [tasks, range, todayIso, timezone]
  );

  const goalStats = React.useMemo(
    () =>
      computeGoalTrajectories(goals, milestones, progressLogs, range, focusYear, timezone),
    [goals, milestones, progressLogs, range, focusYear, timezone]
  );

  const timeStats = React.useMemo(
    () => computeCategoryTimeAnalytics(timeEntries, learningLogs, range),
    [timeEntries, learningLogs, range]
  );

  const varianceStats = React.useMemo(
    () => computePlannedVsActualAnalytics(tasks, timeSummaries, range, timezone),
    [tasks, timeSummaries, range, timezone]
  );

  const habitStats = React.useMemo(
    () => computeHabitAnalyticsSummary(habits, habitLogs, todayIso, weekStartsOn),
    [habits, habitLogs, todayIso, weekStartsOn]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Growth Analytics"
        description={`Read-only reports computed strictly from stored data · ${range.label} · ${timezone}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div
              className="inline-flex rounded-lg border border-border bg-surface p-1"
              role="tablist"
              aria-label="Analytics timeframe"
            >
              {TIMEFRAMES.map((tf) => (
                <button
                  key={tf.key}
                  type="button"
                  role="tab"
                  aria-selected={timeframe === tf.key}
                  onClick={() => setTimeframe(tf.key)}
                  className={cn(
                    'rounded-md px-3 py-1 text-xs font-medium transition-colors',
                    timeframe === tf.key
                      ? 'border border-border bg-card text-foreground shadow-sm'
                      : 'border border-transparent text-muted-foreground hover:text-foreground'
                  )}
                >
                  {tf.label}
                </button>
              ))}
            </div>
            <Button
              size="sm"
              variant="outline"
              disabled={loading || refreshing}
              onClick={() => void loadData(true)}
            >
              <RefreshCw className={cn('h-3.5 w-3.5', refreshing && 'animate-spin')} />
              Refresh
            </Button>
          </div>
        }
      />

      {error && !loading ? (
        <Panel className="border-destructive/30 bg-destructive/5">
          <PanelBody className="flex flex-wrap items-center justify-between gap-3 py-4 text-xs">
            <span className="text-destructive">{error}</span>
            <Button size="sm" variant="outline" onClick={() => void loadData(true)}>
              Retry
            </Button>
          </PanelBody>
        </Panel>
      ) : null}

      {/* Top KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricTile
          label="Task Completion"
          value={taskStats.completionRate === null ? '—' : `${taskStats.completionRate}%`}
          hint={`${taskStats.completed}/${taskStats.total} done · ${taskStats.overdue} overdue`}
          icon={CheckSquare}
          loading={loading}
        />
        <MetricTile
          label="Goal Progress Avg."
          value={
            goalStats.averageProgressPercent === null
              ? '—'
              : `${goalStats.averageProgressPercent}%`
          }
          hint={`${goalStats.measurableGoalsCount} measurable · ${goalStats.focusYear} elapsed ${goalStats.calendarElapsedPercent.toFixed(1)}%`}
          icon={Target}
          loading={loading}
        />
        <MetricTile
          label="Focused Time (Unique)"
          value={formatMinutes(timeStats.uniqueTotalMinutes)}
          hint={`${formatMinutes(timeStats.executionMinutes)} exec · ${formatMinutes(timeStats.learningMinutes)} learn`}
          icon={Clock}
          loading={loading}
        />
        <MetricTile
          label="Habit Consistency"
          value={
            habitStats.avgWeeklyConsistency === null
              ? '—'
              : `${habitStats.avgWeeklyConsistency}%`
          }
          hint={`Weekly avg · ${habitStats.todayCompleted}/${habitStats.todayScheduled} today`}
          icon={Repeat}
          loading={loading}
        />
      </div>

      {loading ? (
        <div className="space-y-4">
          <Skeleton className="h-80 w-full rounded-xl" />
          <div className="grid gap-4 xl:grid-cols-12">
            <Skeleton className="h-80 w-full rounded-xl xl:col-span-7" />
            <Skeleton className="h-80 w-full rounded-xl xl:col-span-5" />
          </div>
          <Skeleton className="h-72 w-full rounded-xl" />
          <Skeleton className="h-64 w-full rounded-xl" />
        </div>
      ) : (
        <div className="space-y-5">
          {/* Primary wide chart */}
          <TaskTrendsCard data={taskStats} periodLabel={range.label} />

          {/* Secondary analytical pair */}
          <div className="grid gap-5 xl:grid-cols-12">
            <div className="xl:col-span-7">
              <GoalTrajectoriesCard data={goalStats} />
            </div>
            <div className="xl:col-span-5">
              <CategoryTimeCard data={timeStats} periodLabel={range.label} />
            </div>
          </div>

          {/* Planned vs Actual comparison */}
          <PlannedVsActualCard data={varianceStats} periodLabel={range.label} />

          {/* Wide bottom GitHub-style Habit Heatmap */}
          <HabitConsistencyCard
            data={habitStats}
            habitLogs={habitLogs}
            todayIso={todayIso}
          />
        </div>
      )}
    </div>
  );
}

export default AnalyticsPage;
