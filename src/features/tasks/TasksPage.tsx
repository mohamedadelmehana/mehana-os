import * as React from 'react';
import {
  Plus,
  Search,
  CheckSquare,
  CheckCircle2,
  Circle,
  Play,
  Square,
  Pencil,
  Trash2,
  Clock,
  AlertCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/PageHeader';
import { EmptyState } from '@/components/shared/EmptyState';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/form-fields';
import { Badge } from '@/components/ui/badge';
import { Panel, PanelBody } from '@/components/ui/panel';
import { Skeleton } from '@/components/ui/skeleton';
import { Modal, ModalContent } from '@/components/ui/dialog';
import {
  GOAL_CATEGORIES,
  GOAL_CATEGORY_LABELS,
  PRIORITIES,
  PRIORITY_LABELS,
  TASK_STATUSES,
  TASK_STATUS_LABELS,
} from '@/lib/constants';
import {
  calculateTaskCompletionRate,
  formatMinutes,
  isTaskOverdue,
  todayDateString,
} from '@/lib/metrics';
import { listGoals, type GoalRow } from '@/lib/services/goalsService';
import {
  addManualTimeEntry,
  deleteTask,
  getActiveTimer,
  listTasks,
  listTaskTimeSummaries,
  setTaskStatus,
  startTaskTimer,
  stopActiveTimer,
  type TaskRow,
  type TimeEntryRow,
} from '@/lib/services/tasksService';
import { TaskFormModal } from './TaskFormModal';
import { DailyReviewPanel, WeeklyReviewPanel } from './ReviewsPanel';
import { LiveTimerBadge } from './LiveTimerBadge';
import { formatElapsedHms, getElapsedSeconds } from './useElapsedTimer';

type ActiveTab = 'tasks' | 'daily_review' | 'weekly_review';

export function TasksPage() {
  const [tab, setTab] = React.useState<ActiveTab>('tasks');
  const [tasks, setTasks] = React.useState<TaskRow[]>([]);
  const [goals, setGoals] = React.useState<GoalRow[]>([]);
  const [actualByTask, setActualByTask] = React.useState<Map<string, number>>(
    new Map()
  );
  const [activeTimer, setActiveTimer] = React.useState<TimeEntryRow | null>(null);
  const [loading, setLoading] = React.useState(true);

  const [search, setSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState('all');
  const [categoryFilter, setCategoryFilter] = React.useState('all');
  const [priorityFilter, setPriorityFilter] = React.useState('all');

  const [formOpen, setFormOpen] = React.useState(false);
  const [editingTask, setEditingTask] = React.useState<TaskRow | null>(null);
  const [logTimeTask, setLogTimeTask] = React.useState<TaskRow | null>(null);
  const [manualMinutes, setManualMinutes] = React.useState('30');
  const [manualNote, setManualNote] = React.useState('');
  const [manualSaving, setManualSaving] = React.useState(false);
  const [timerBusy, setTimerBusy] = React.useState(false);

  const todayIso = todayDateString();

  const loadData = React.useCallback(async () => {
    try {
      const [t, g, summaries, timer] = await Promise.all([
        listTasks(),
        listGoals(),
        listTaskTimeSummaries(),
        getActiveTimer(),
      ]);
      setTasks(t);
      setGoals(g);
      const map = new Map<string, number>();
      for (const s of summaries) {
        map.set(s.task_id, s.actual_minutes);
      }
      setActualByTask(map);
      setActiveTimer(timer);
    } catch (err) {
      toast.error('Failed to load tasks', {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  const goalMap = React.useMemo(() => {
    const m = new Map<string, GoalRow>();
    for (const g of goals) m.set(g.id, g);
    return m;
  }, [goals]);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
      if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
      if (q && !t.title.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [tasks, search, statusFilter, categoryFilter, priorityFilter]);

  const rate = calculateTaskCompletionRate(tasks);

  const handleToggleDone = async (task: TaskRow) => {
    try {
      const next = task.status === 'completed' ? 'planned' : 'completed';
      await setTaskStatus(task.id, next);
      await loadData();
    } catch (err) {
      toast.error('Could not update task', {
        description: err instanceof Error ? err.message : undefined,
      });
    }
  };

  const handleDelete = async (task: TaskRow) => {
    if (!window.confirm(`Delete task "${task.title}"?`)) return;
    try {
      await deleteTask(task.id);
      toast.success('Task deleted');
      await loadData();
    } catch (err) {
      toast.error('Delete failed', {
        description: err instanceof Error ? err.message : undefined,
      });
    }
  };

  const handleStartTimer = async (task: TaskRow) => {
    if (timerBusy) return;
    if (activeTimer) {
      toast.error('Stop the active timer before starting another');
      return;
    }
    setTimerBusy(true);
    try {
      await startTaskTimer(task);
      toast.success(`Timer started for "${task.title}"`);
      await loadData();
    } catch (err) {
      toast.error('Could not start timer', {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setTimerBusy(false);
    }
  };

  const handleStopTimer = async () => {
    if (timerBusy || !activeTimer) return;
    setTimerBusy(true);
    try {
      const startedAt = activeTimer.started_at;
      const stopped = await stopActiveTimer(activeTimer.id);
      const endMs = stopped.ended_at ? Date.parse(stopped.ended_at) : Date.now();
      const elapsedLabel = formatElapsedHms(getElapsedSeconds(startedAt, endMs));
      const savedMins = stopped.duration_minutes ?? 0;
      toast.success(`Timer stopped — recorded ${elapsedLabel}`, {
        description: `Saved ${formatMinutes(savedMins)} to time entries.`,
      });
      await loadData();
    } catch (err) {
      toast.error('Could not stop timer', {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setTimerBusy(false);
    }
  };

  const handleManualTimeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!logTimeTask) return;
    const mins = Number(manualMinutes);
    if (!Number.isInteger(mins) || mins <= 0 || mins > 1440) {
      toast.error('Enter whole minutes between 1 and 1440');
      return;
    }
    setManualSaving(true);
    try {
      await addManualTimeEntry({
        taskId: logTimeTask.id,
        category: logTimeTask.category,
        projectId: logTimeTask.project_id,
        entryDate: todayIso,
        durationMinutes: mins,
        note: manualNote,
      });
      toast.success(`Logged ${mins}m on "${logTimeTask.title}"`);
      setLogTimeTask(null);
      setManualMinutes('30');
      setManualNote('');
      await loadData();
    } catch (err) {
      toast.error('Could not log time', {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setManualSaving(false);
    }
  };

  const activeTimerTask = activeTimer?.task_id
    ? tasks.find((t) => t.id === activeTimer.task_id)
    : undefined;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Daily Execution"
        description="Execute prioritized tasks, track real time entries, and complete daily & weekly reviews."
        badge={
          <Badge tone="outline">
            {rate.completed}/{rate.total} completed
            {rate.percent !== null ? ` (${rate.percent}%)` : ''}
          </Badge>
        }
        actions={
          <div className="flex items-center gap-2">
            {activeTimer ? (
              <Button
                size="sm"
                variant="danger"
                disabled={timerBusy}
                onClick={() => void handleStopTimer()}
              >
                <Square className="h-3.5 w-3.5" />
                Stop timer
              </Button>
            ) : null}
            <Button
              size="sm"
              onClick={() => {
                setEditingTask(null);
                setFormOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              New task
            </Button>
          </div>
        }
      />

      {activeTimer ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/35 bg-primary/10 px-5 py-3.5 text-xs">
          <div className="flex flex-wrap items-center gap-2.5">
            <LiveTimerBadge startedAt={activeTimer.started_at} />
            <span className="text-foreground/90">
              <strong className="text-foreground">
                {activeTimerTask?.title ?? 'Task'}
              </strong>{' '}
              <span className="text-muted-foreground">
                (started {new Date(activeTimer.started_at).toLocaleTimeString()})
              </span>
            </span>
          </div>
          <Button
            size="sm"
            variant="outline"
            disabled={timerBusy}
            onClick={() => void handleStopTimer()}
          >
            <Square className="h-3.5 w-3.5" />
            Stop & save
          </Button>
        </div>
      ) : null}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-border pb-3">
        {(
          [
            ['tasks', 'Tasks'],
            ['daily_review', 'Daily Review'],
            ['weekly_review', 'Weekly Review'],
          ] as [ActiveTab, string][]
        ).map(([id, label]) => (
          <Button
            key={id}
            size="sm"
            variant={tab === id ? 'primary' : 'ghost'}
            onClick={() => setTab(id)}
          >
            {label}
          </Button>
        ))}
      </div>

      {tab === 'daily_review' ? (
        <DailyReviewPanel />
      ) : tab === 'weekly_review' ? (
        <WeeklyReviewPanel />
      ) : (
        <div className="space-y-4">
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative">
              <Search className="pointer-events-none absolute start-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search tasks..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-8"
              />
            </div>
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by status"
            >
              <option value="all">All statuses</option>
              {TASK_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {TASK_STATUS_LABELS[s]}
                </option>
              ))}
            </Select>
            <Select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter by category"
            >
              <option value="all">All categories</option>
              {GOAL_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {GOAL_CATEGORY_LABELS[c]}
                </option>
              ))}
            </Select>
            <Select
              value={priorityFilter}
              onChange={(e) => setPriorityFilter(e.target.value)}
              aria-label="Filter by priority"
            >
              <option value="all">All priorities</option>
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {PRIORITY_LABELS[p]}
                </option>
              ))}
            </Select>
          </div>

          {loading ? (
            <div className="space-y-2.5">
              {[1, 2, 3, 4].map((i) => (
                <Skeleton key={i} className="h-16 rounded-lg" />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <EmptyState
              icon={CheckSquare}
              title={tasks.length === 0 ? 'No tasks created yet' : 'No matching tasks'}
              description={
                tasks.length === 0
                  ? 'Add your first task to start planning execution and logging real focus time.'
                  : 'Try adjusting your filters.'
              }
              action={
                tasks.length === 0 ? (
                  <Button
                    size="sm"
                    onClick={() => {
                      setEditingTask(null);
                      setFormOpen(true);
                    }}
                  >
                    <Plus className="h-4 w-4" />
                    Add first task
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <Panel>
              <PanelBody className="divide-y divide-border p-0">
                {filtered.map((task) => {
                  const overdue = isTaskOverdue(task, todayIso);
                  const actual = actualByTask.get(task.id) ?? 0;
                  const goal = task.goal_id ? goalMap.get(task.goal_id) : undefined;
                  const isRunningHere = activeTimer?.task_id === task.id;
                  return (
                    <div
                      key={task.id}
                      className="flex flex-col gap-3 px-4 py-3.5 transition-colors hover:bg-surface-elevated/50 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex min-w-0 flex-1 items-start gap-3">
                        <button
                          type="button"
                          onClick={() => void handleToggleDone(task)}
                          className="mt-0.5 shrink-0"
                          aria-label="Toggle task completion"
                        >
                          {task.status === 'completed' ? (
                            <CheckCircle2 className="h-4 w-4 text-primary" />
                          ) : (
                            <Circle className="h-4 w-4 text-muted-foreground hover:text-foreground" />
                          )}
                        </button>
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={
                                task.status === 'completed'
                                  ? 'text-sm font-medium text-muted-foreground line-through'
                                  : 'text-sm font-medium text-foreground'
                              }
                            >
                              {task.title}
                            </span>
                            {overdue ? (
                              <Badge tone="danger">
                                <AlertCircle className="mr-1 h-3 w-3" />
                                Overdue
                              </Badge>
                            ) : null}
                          </div>
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
                            <Badge tone="outline">
                              {TASK_STATUS_LABELS[task.status]}
                            </Badge>
                            <Badge tone="neutral">
                              {PRIORITY_LABELS[task.priority]}
                            </Badge>
                            <span>{GOAL_CATEGORY_LABELS[task.category]}</span>
                            {goal ? (
                              <span className="truncate text-primary/90">
                                → {goal.title}
                              </span>
                            ) : null}
                            {task.due_date ? (
                              <span className="font-mono">Due {task.due_date}</span>
                            ) : null}
                            <span className="font-mono tabular-nums">
                              Est {formatMinutes(task.estimated_minutes)} / Act{' '}
                              {formatMinutes(actual)}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1 pl-7 sm:pl-0">
                        {isRunningHere && activeTimer ? (
                          <div className="flex items-center gap-1.5">
                            <LiveTimerBadge startedAt={activeTimer.started_at} compact />
                            <Button
                              size="sm"
                              variant="danger"
                              disabled={timerBusy}
                              onClick={() => void handleStopTimer()}
                            >
                              <Square className="h-3 w-3" />
                              Stop
                            </Button>
                          </div>
                        ) : (
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7"
                            title={
                              activeTimer
                                ? 'Stop the running timer first'
                                : 'Start timer'
                            }
                            aria-label="Start timer"
                            disabled={timerBusy || Boolean(activeTimer)}
                            onClick={() => void handleStartTimer(task)}
                          >
                            <Play className="h-3.5 w-3.5" />
                          </Button>
                        )}
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7"
                          title="Log manual time"
                          aria-label="Log manual time"
                          onClick={() => setLogTimeTask(task)}
                        >
                          <Clock className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7"
                          aria-label="Edit task"
                          onClick={() => {
                            setEditingTask(task);
                            setFormOpen(true);
                          }}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7"
                          aria-label="Delete task"
                          onClick={() => void handleDelete(task)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </PanelBody>
            </Panel>
          )}
        </div>
      )}

      <TaskFormModal
        open={formOpen}
        onOpenChange={setFormOpen}
        editingTask={editingTask}
        goals={goals}
        onSaved={loadData}
      />

      <Modal
        open={Boolean(logTimeTask)}
        onOpenChange={(open) => {
          if (!open) setLogTimeTask(null);
        }}
      >
        <ModalContent
          title="Log Time Entry"
          description={logTimeTask ? `Add manual focus minutes for "${logTimeTask.title}".` : undefined}
        >
          <form onSubmit={handleManualTimeSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="manual-mins">Duration (minutes)</Label>
              <Input
                id="manual-mins"
                type="number"
                min="1"
                max="1440"
                value={manualMinutes}
                onChange={(e) => setManualMinutes(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="manual-note">Note (optional)</Label>
              <Input
                id="manual-note"
                value={manualNote}
                onChange={(e) => setManualNote(e.target.value)}
                placeholder="What did you accomplish?"
              />
            </div>
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setLogTimeTask(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={manualSaving}>
                Log entry
              </Button>
            </div>
          </form>
        </ModalContent>
      </Modal>
    </div>
  );
}
