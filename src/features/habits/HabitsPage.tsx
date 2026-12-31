import * as React from 'react';
import {
  Archive,
  BarChart2,
  CheckCircle2,
  Circle,
  Flame,
  Pencil,
  Plus,
  Repeat,
  RotateCcw,
  Target,
  TrendingUp,
} from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/PageHeader';
import { MetricTile } from '@/components/shared/MetricTile';
import { EmptyState } from '@/components/shared/EmptyState';
import { Panel, PanelBody, PanelHeader, PanelTitle } from '@/components/ui/panel';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ProgressBar, Select } from '@/components/ui/form-fields';
import { Modal, ModalContent } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { GOAL_CATEGORIES, GOAL_CATEGORY_LABELS } from '@/lib/constants';
import {
  addDaysToDateString,
  formatLongDate,
  getTodayInTimezone,
  getWeekStartDateString,
} from '@/lib/dates';
import {
  buildHabitHistoryCalendar,
  calculateDailyHabitsOverview,
  calculateHabitStats,
  formatHabitSchedule,
  getHabitIcon,
  isHabitScheduledOnDate,
} from '@/lib/habits';
import {
  archiveHabit,
  completeHabitForDate,
  listHabitLogs,
  listHabits,
  restoreHabit,
  undoHabitCompletionForDate,
  type HabitLogRow,
  type HabitRow,
} from '@/lib/services/habitsService';
import { listGoals, type GoalRow } from '@/lib/services/goalsService';
import { useAuth } from '@/features/auth/AuthContext';
import { HabitFormModal } from './HabitFormModal';
import { HabitDetailModal } from './HabitDetailModal';
import { cn } from '@/lib/utils';

type TabKey = 'today' | 'active' | 'archived';

export function HabitsPage() {
  const { settings } = useAuth();
  const timezone = settings?.timezone ?? 'Africa/Cairo';
  const weekStartsOn = settings?.week_starts_on ?? 'saturday';
  const todayIso = React.useMemo(() => getTodayInTimezone(timezone), [timezone]);
  const weekDates = React.useMemo(() => {
    const start = getWeekStartDateString(todayIso, weekStartsOn);
    return Array.from({ length: 7 }, (_, i) => addDaysToDateString(start, i));
  }, [todayIso, weekStartsOn]);

  const [habits, setHabits] = React.useState<HabitRow[]>([]);
  const [logs, setLogs] = React.useState<HabitLogRow[]>([]);
  const [goals, setGoals] = React.useState<GoalRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [tab, setTab] = React.useState<TabKey>('today');
  const [categoryFilter, setCategoryFilter] = React.useState<string>('all');
  const [busyHabitId, setBusyHabitId] = React.useState<string | null>(null);

  const [formOpen, setFormOpen] = React.useState(false);
  const [editingHabit, setEditingHabit] = React.useState<HabitRow | null>(null);
  const [detailHabit, setDetailHabit] = React.useState<HabitRow | null>(null);
  const [confirmArchiveHabit, setConfirmArchiveHabit] = React.useState<HabitRow | null>(
    null
  );

  const loadData = React.useCallback(async () => {
    setError(null);
    try {
      const [h, l, g] = await Promise.all([
        listHabits(),
        listHabitLogs(),
        listGoals(),
      ]);
      setHabits(h);
      setLogs(l);
      setGoals(g);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to load habits';
      setError(msg);
      toast.error('Failed to load habits', { description: msg });
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  const logsByHabit = React.useMemo(() => {
    const map = new Map<string, HabitLogRow[]>();
    for (const log of logs) {
      const arr = map.get(log.habit_id) ?? [];
      arr.push(log);
      map.set(log.habit_id, arr);
    }
    return map;
  }, [logs]);

  const activeHabits = React.useMemo(
    () => habits.filter((h) => !h.archived_at),
    [habits]
  );
  const archivedHabits = React.useMemo(
    () => habits.filter((h) => Boolean(h.archived_at)),
    [habits]
  );

  const overview = React.useMemo(
    () => calculateDailyHabitsOverview(habits, logsByHabit, todayIso),
    [habits, logsByHabit, todayIso]
  );

  const filteredHabits = React.useMemo(() => {
    const base =
      tab === 'archived'
        ? archivedHabits
        : tab === 'today'
          ? activeHabits.filter((h) => isHabitScheduledOnDate(h, todayIso))
          : activeHabits;

    if (categoryFilter === 'all') return base;
    return base.filter((h) => h.category === categoryFilter);
  }, [tab, activeHabits, archivedHabits, categoryFilter, todayIso]);

  const handleToggleDate = async (
    habit: HabitRow,
    dateIso: string,
    currentlyCompleted: boolean
  ) => {
    setBusyHabitId(habit.id);
    try {
      if (currentlyCompleted) {
        await undoHabitCompletionForDate(habit.id, dateIso);
        toast.success('Completion removed', {
          description: `${habit.name} · ${dateIso}`,
        });
      } else {
        await completeHabitForDate(habit.id, dateIso);
        toast.success('Habit completed', {
          description: `${habit.name} · ${dateIso}`,
        });
      }
      await loadData();
    } catch (err) {
      toast.error('Could not update completion', {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setBusyHabitId(null);
    }
  };

  const handleArchiveConfirmed = async () => {
    if (!confirmArchiveHabit) return;
    setBusyHabitId(confirmArchiveHabit.id);
    try {
      await archiveHabit(confirmArchiveHabit.id);
      toast.success('Habit archived', {
        description: 'Historical completions have been preserved.',
      });
      setConfirmArchiveHabit(null);
      await loadData();
    } catch (err) {
      toast.error('Could not archive habit', {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setBusyHabitId(null);
    }
  };

  const handleRestore = async (habit: HabitRow) => {
    setBusyHabitId(habit.id);
    try {
      await restoreHabit(habit.id);
      toast.success('Habit restored');
      await loadData();
    } catch (err) {
      toast.error('Could not restore habit', {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setBusyHabitId(null);
    }
  };

  const openCreateModal = () => {
    setEditingHabit(null);
    setFormOpen(true);
  };

  const openEditModal = (habit: HabitRow) => {
    setEditingHabit(habit);
    setFormOpen(true);
  };

  const detailLogs = detailHabit ? logsByHabit.get(detailHabit.id) ?? [] : [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Habits Tracker"
        description={`${formatLongDate(todayIso)} · Timezone: ${timezone}`}
        actions={
          <Button size="sm" onClick={openCreateModal}>
            <Plus className="h-4 w-4" />
            New habit
          </Button>
        }
      />

      {/* Daily Summary KPI Tiles */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricTile
          label="Daily Completion"
          value={overview.percent === null ? '—' : `${overview.percent}%`}
          hint={
            overview.scheduledCount === 0
              ? 'No habits scheduled today'
              : `${overview.completedCount} of ${overview.scheduledCount} completed`
          }
          icon={TrendingUp}
          loading={loading}
        />
        <MetricTile
          label="Completed Today"
          value={String(overview.completedCount)}
          hint="Scheduled habits finished"
          icon={CheckCircle2}
          loading={loading}
        />
        <MetricTile
          label="Remaining Today"
          value={String(overview.remainingCount)}
          hint="Still pending today"
          icon={Target}
          loading={loading}
        />
        <MetricTile
          label="Active Habits"
          value={String(activeHabits.length)}
          hint={`${archivedHabits.length} archived`}
          icon={Repeat}
          loading={loading}
        />
      </div>

      {/* Daily Progress Bar */}
      <Panel>
        <PanelHeader className="flex-row items-center justify-between space-y-0 pb-3">
          <PanelTitle>Today&apos;s Progress</PanelTitle>
          <span className="font-mono text-xs text-muted-foreground tabular-nums">
            {overview.completedCount} / {overview.scheduledCount} completed ·{' '}
            {overview.remainingCount} remaining
          </span>
        </PanelHeader>
        <PanelBody className="pt-0">
          <ProgressBar value={overview.percent} className="h-2" />
        </PanelBody>
      </Panel>

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-border bg-surface p-1">
          {(
            [
              { key: 'today', label: `Today (${overview.scheduledCount})` },
              { key: 'active', label: `All Active (${activeHabits.length})` },
              { key: 'archived', label: `Archived (${archivedHabits.length})` },
            ] as { key: TabKey; label: string }[]
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={cn(
                'rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                tab === item.key
                  ? 'bg-card text-foreground shadow-sm border border-border'
                  : 'text-muted-foreground hover:text-foreground border border-transparent'
              )}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="w-full sm:w-56">
          <Select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
          >
            <option value="all">All categories</option>
            {GOAL_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {GOAL_CATEGORY_LABELS[c]}
              </option>
            ))}
          </Select>
        </div>
      </div>

      {/* Error State */}
      {error && !loading ? (
        <Panel className="border-destructive/30 bg-destructive/5">
          <PanelBody className="flex flex-wrap items-center justify-between gap-3 py-4 text-xs">
            <span className="text-destructive">{error}</span>
            <Button size="sm" variant="outline" onClick={() => void loadData()}>
              Retry
            </Button>
          </PanelBody>
        </Panel>
      ) : null}

      {/* Habit List */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <Skeleton key={n} className="h-20 w-full rounded-xl" />
          ))}
        </div>
      ) : filteredHabits.length === 0 ? (
        <Panel>
          <PanelBody>
            <EmptyState
              icon={Repeat}
              title={
                tab === 'archived'
                  ? 'No archived habits'
                  : tab === 'today'
                    ? 'No habits scheduled for today'
                    : 'No habits yet'
              }
              description={
                tab === 'archived'
                  ? 'Archived habits appear here with their full completion history intact.'
                  : tab === 'today'
                    ? 'Create a daily or weekday habit, or switch to All Active to review your routines.'
                    : 'Build repeatable daily, weekday, or weekly-count habits backed by real streak analytics.'
              }
              action={
                tab !== 'archived' ? (
                  <Button size="sm" onClick={openCreateModal}>
                    <Plus className="h-4 w-4" />
                    Create habit
                  </Button>
                ) : undefined
              }
            />
          </PanelBody>
        </Panel>
      ) : (
        <div className="space-y-3">
          {filteredHabits.map((habit) => {
            const habitLogs = logsByHabit.get(habit.id) ?? [];
            const stats = calculateHabitStats(habit, habitLogs, todayIso, weekStartsOn);
            const Icon = getHabitIcon(habit.icon);
            const isBusy = busyHabitId === habit.id;
            const isArchived = Boolean(habit.archived_at);

            return (
              <Panel
                key={habit.id}
                className={cn(
                  'transition-colors hover:border-primary/35',
                  stats.completedToday && !isArchived && 'border-primary/30 bg-primary/[0.02]'
                )}
              >
                <PanelBody className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
                  {/* Left: Check-in button + identity */}
                  <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center">
                    {!isArchived ? (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          void handleToggleDate(habit, todayIso, stats.completedToday)
                        }
                        aria-label={
                          stats.completedToday
                            ? `Undo completion for ${habit.name}`
                            : `Complete ${habit.name} for today`
                        }
                        className="mt-0.5 shrink-0 rounded-full transition-transform hover:scale-105 disabled:opacity-50 sm:mt-0"
                      >
                        {stats.completedToday ? (
                          <CheckCircle2
                            className="h-6 w-6"
                            style={{ color: habit.color }}
                          />
                        ) : (
                          <Circle className="h-6 w-6 text-muted-foreground hover:text-foreground" />
                        )}
                      </button>
                    ) : null}

                    <div
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border"
                      style={{
                        borderColor: `${habit.color}55`,
                        backgroundColor: `${habit.color}18`,
                        color: habit.color,
                      }}
                    >
                      <Icon className="h-4 w-4" />
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={cn(
                            'truncate text-sm font-semibold text-foreground',
                            stats.completedToday && !isArchived && 'text-foreground/90'
                          )}
                        >
                          {habit.name}
                        </span>
                        {habit.daily_target ? (
                          <Badge tone="outline">{habit.daily_target}</Badge>
                        ) : null}
                        {isArchived ? <Badge tone="neutral">Archived</Badge> : null}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                        <span>{GOAL_CATEGORY_LABELS[habit.category]}</span>
                        <span>·</span>
                        <span>{formatHabitSchedule(habit)}</span>
                        {stats.weeklyConsistency.scheduled > 0 ? (
                          <>
                            <span>·</span>
                            <span className="font-mono tabular-nums">
                              Week: {stats.weeklyConsistency.completed}/
                              {stats.weeklyConsistency.scheduled}
                            </span>
                          </>
                        ) : null}
                        <span className="font-mono tabular-nums">
                          · Rate:{' '}
                          {stats.completionRate.percent === null
                            ? '—'
                            : `${stats.completionRate.percent}%`}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Right: Weekly strip + streak + actions */}
                  <div className="flex shrink-0 flex-wrap items-center justify-between gap-2.5 sm:justify-end">
                    {!isArchived ? (
                      <div
                        className="hidden items-center gap-1 md:flex"
                        aria-label="Weekly consistency"
                        title="This week"
                      >
                        {buildHabitHistoryCalendar(habit, habitLogs, weekDates, todayIso).map(
                          (day) => (
                            <span
                              key={day.date}
                              title={`${day.date}: ${day.state.replace('_', ' ')}`}
                              className={cn(
                                'h-3 w-3 rounded-[3px] border',
                                day.state === 'completed' && 'border-transparent',
                                day.state === 'missed' &&
                                  'border-red-500/35 bg-red-500/15',
                                day.state === 'pending_today' &&
                                  'border-primary/70 bg-primary/15',
                                day.state === 'unscheduled' &&
                                  'border-border/50 bg-background/40',
                                (day.state === 'before_start' || day.state === 'future') &&
                                  'border-border/40 bg-transparent opacity-40'
                              )}
                              style={
                                day.state === 'completed'
                                  ? { backgroundColor: habit.color }
                                  : undefined
                              }
                            />
                          )
                        )}
                      </div>
                    ) : null}

                    <div
                      className="inline-flex items-center gap-1 rounded-md border border-border bg-surface px-2.5 py-1 font-mono text-xs text-foreground tabular-nums"
                      title={`Current streak (${stats.longestStreak} ${stats.streakUnit} best)`}
                    >
                      <Flame className="h-3.5 w-3.5 text-warning" />
                      {stats.currentStreak}
                      {stats.streakUnit === 'weeks' ? 'w' : 'd'}
                      <span className="text-[10px] text-muted-foreground">
                        /{stats.longestStreak}
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8"
                        onClick={() => setDetailHabit(habit)}
                        aria-label={`View analytics for ${habit.name}`}
                        title="Analytics & history"
                      >
                        <BarChart2 className="h-4 w-4" />
                      </Button>

                      {!isArchived ? (
                        <>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8"
                            onClick={() => openEditModal(habit)}
                            aria-label={`Edit ${habit.name}`}
                            title="Edit habit"
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8"
                            onClick={() => setConfirmArchiveHabit(habit)}
                            aria-label={`Archive ${habit.name}`}
                            title="Archive habit"
                          >
                            <Archive className="h-4 w-4" />
                          </Button>
                        </>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={isBusy}
                          onClick={() => void handleRestore(habit)}
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Restore
                        </Button>
                      )}
                    </div>
                  </div>
                </PanelBody>
              </Panel>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      <HabitFormModal
        open={formOpen}
        onOpenChange={setFormOpen}
        editingHabit={editingHabit}
        goals={goals}
        todayIso={todayIso}
        onSaved={loadData}
      />

      {/* Analytics & Calendar Detail Modal */}
      <HabitDetailModal
        habit={detailHabit}
        logs={detailLogs}
        todayIso={todayIso}
        weekStartsOn={weekStartsOn}
        open={Boolean(detailHabit)}
        onOpenChange={(open) => {
          if (!open) setDetailHabit(null);
        }}
        onToggleDate={handleToggleDate}
      />

      {/* Archive Confirmation Modal */}
      <Modal
        open={Boolean(confirmArchiveHabit)}
        onOpenChange={(open) => {
          if (!open) setConfirmArchiveHabit(null);
        }}
      >
        <ModalContent
          title="Archive habit?"
          description="Archiving removes this habit from daily tracking while preserving all historical completion data. You can restore it anytime."
          className="max-w-md"
        >
          <div className="space-y-4">
            {confirmArchiveHabit ? (
              <div className="rounded-md border border-border bg-surface px-3 py-2 text-xs font-medium text-foreground">
                {confirmArchiveHabit.name}
              </div>
            ) : null}
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => setConfirmArchiveHabit(null)}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                disabled={busyHabitId === confirmArchiveHabit?.id}
                onClick={() => void handleArchiveConfirmed()}
              >
                <Archive className="h-4 w-4" />
                Archive habit
              </Button>
            </div>
          </div>
        </ModalContent>
      </Modal>
    </div>
  );
}
