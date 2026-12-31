import * as React from 'react';
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns';
import { ChevronLeft, ChevronRight, Plus, Target, CheckSquare } from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/PageHeader';
import { Button } from '@/components/ui/button';
import { Panel, PanelBody } from '@/components/ui/panel';
import { Badge } from '@/components/ui/badge';
import { WEEK_START_INDEX } from '@/lib/constants';
import { todayDateString } from '@/lib/metrics';
import { listGoals, type GoalRow } from '@/lib/services/goalsService';
import { listTasks, type TaskRow } from '@/lib/services/tasksService';
import { TaskFormModal } from '@/features/tasks/TaskFormModal';
import { useAuth } from '@/features/auth/AuthContext';
import { cn } from '@/lib/utils';

export function CalendarPage() {
  const { settings } = useAuth();
  const weekStartsOn = WEEK_START_INDEX[settings?.week_starts_on ?? 'saturday'];

  const [cursor, setCursor] = React.useState(() => new Date());
  const [tasks, setTasks] = React.useState<TaskRow[]>([]);
  const [goals, setGoals] = React.useState<GoalRow[]>([]);
  const [loading, setLoading] = React.useState(true);

  const [selectedDate, setSelectedDate] = React.useState<string>(todayDateString());
  const [taskModalOpen, setTaskModalOpen] = React.useState(false);

  const todayIso = todayDateString();

  const loadData = React.useCallback(async () => {
    try {
      const [t, g] = await Promise.all([listTasks(), listGoals()]);
      setTasks(t);
      setGoals(g);
    } catch (err) {
      toast.error('Failed to load calendar items', {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  const monthStart = startOfMonth(cursor);
  const monthEnd = endOfMonth(cursor);
  const gridStart = startOfWeek(monthStart, { weekStartsOn });
  const gridEnd = endOfWeek(monthEnd, { weekStartsOn });
  const days = eachDayOfInterval({ start: gridStart, end: gridEnd });

  const tasksByDate = React.useMemo(() => {
    const map = new Map<string, TaskRow[]>();
    for (const t of tasks) {
      const key =
        t.due_date ?? (t.scheduled_start ? format(new Date(t.scheduled_start), 'yyyy-MM-dd') : null);
      if (!key) continue;
      const arr = map.get(key) ?? [];
      arr.push(t);
      map.set(key, arr);
    }
    return map;
  }, [tasks]);

  const goalsByDate = React.useMemo(() => {
    const map = new Map<string, GoalRow[]>();
    for (const g of goals) {
      const arr = map.get(g.deadline) ?? [];
      arr.push(g);
      map.set(g.deadline, arr);
    }
    return map;
  }, [goals]);

  const weekdayLabels = React.useMemo(
    () => days.slice(0, 7).map((d) => format(d, 'EEE')),
    [days]
  );

  const selectedTasks = tasksByDate.get(selectedDate) ?? [];
  const selectedGoals = goalsByDate.get(selectedDate) ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Calendar"
        description="Unified month view of task due dates, scheduled blocks, and goal deadlines."
        actions={
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setCursor(subMonths(cursor, 1))}
              aria-label="Previous month"
            >
              <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setCursor(new Date());
                setSelectedDate(todayIso);
              }}
            >
              {format(cursor, 'MMMM yyyy')}
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setCursor(addMonths(cursor, 1))}
              aria-label="Next month"
            >
              <ChevronRight className="h-4 w-4 rtl:rotate-180" />
            </Button>
            <Button size="sm" onClick={() => setTaskModalOpen(true)}>
              <Plus className="h-4 w-4" />
              Add task
            </Button>
          </div>
        }
      />

      <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
        <Panel>
          <PanelBody className="p-3 sm:p-4">
            <div className="grid grid-cols-7 gap-1 pb-2 text-center font-mono text-[10px] uppercase tracking-wider text-muted-foreground">
              {weekdayLabels.map((lbl) => (
                <div key={lbl}>{lbl}</div>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1">
              {days.map((day) => {
                const iso = format(day, 'yyyy-MM-dd');
                const dayTasks = tasksByDate.get(iso) ?? [];
                const dayGoals = goalsByDate.get(iso) ?? [];
                const isToday = iso === todayIso;
                const isSelected = iso === selectedDate;
                const inMonth = isSameMonth(day, cursor);
                return (
                  <button
                    key={iso}
                    type="button"
                    onClick={() => setSelectedDate(iso)}
                    className={cn(
                      'flex min-h-[76px] flex-col items-start rounded-md border p-1.5 text-left transition-colors sm:min-h-[92px]',
                      inMonth
                        ? 'border-border bg-surface hover:bg-surface-elevated'
                        : 'border-border/40 bg-background/40 text-muted-foreground/50',
                      isSelected && 'border-primary ring-1 ring-primary/40',
                      isToday && !isSelected && 'border-primary/50'
                    )}
                  >
                    <span
                      className={cn(
                        'font-mono text-[11px] tabular-nums',
                        isToday ? 'font-bold text-primary' : 'text-foreground/85'
                      )}
                    >
                      {format(day, 'd')}
                    </span>
                    <div className="mt-1 w-full space-y-0.5 overflow-hidden">
                      {dayTasks.slice(0, 2).map((t) => (
                        <div
                          key={t.id}
                          className={cn(
                            'truncate rounded px-1 py-0.5 text-[10px]',
                            t.status === 'completed'
                              ? 'bg-secondary text-muted-foreground line-through'
                              : 'bg-primary/15 text-primary'
                          )}
                        >
                          {t.title}
                        </div>
                      ))}
                      {dayGoals.slice(0, 1).map((g) => (
                        <div
                          key={g.id}
                          className="truncate rounded border border-border bg-card px-1 py-0.5 text-[10px] text-foreground"
                        >
                          ★ {g.title}
                        </div>
                      ))}
                      {dayTasks.length + dayGoals.length > 3 ? (
                        <div className="px-1 text-[9px] text-muted-foreground">
                          +{dayTasks.length + dayGoals.length - 3} more
                        </div>
                      ) : null}
                    </div>
                  </button>
                );
              })}
            </div>
          </PanelBody>
        </Panel>

        <Panel className="h-fit">
          <PanelBody className="space-y-4 p-4">
            <div className="flex items-center justify-between">
              <h3 className="font-mono text-xs font-semibold text-foreground">
                {selectedDate}
              </h3>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setTaskModalOpen(true)}
              >
                <Plus className="h-3.5 w-3.5" />
                Task
              </Button>
            </div>

            {loading ? (
              <p className="text-xs text-muted-foreground">Loading schedule...</p>
            ) : selectedTasks.length === 0 && selectedGoals.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Nothing scheduled for this day.
              </p>
            ) : (
              <div className="space-y-3">
                {selectedTasks.length > 0 ? (
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                      <CheckSquare className="h-3.5 w-3.5" />
                      Tasks ({selectedTasks.length})
                    </div>
                    {selectedTasks.map((t) => (
                      <div
                        key={t.id}
                        className="rounded-md border border-border bg-surface p-2 text-xs"
                      >
                        <div className="font-medium text-foreground">{t.title}</div>
                        <div className="mt-1 flex items-center gap-1.5">
                          <Badge tone="outline">{t.status}</Badge>
                          <Badge tone="neutral">{t.priority}</Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : null}

                {selectedGoals.length > 0 ? (
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                      <Target className="h-3.5 w-3.5" />
                      Goal Deadlines ({selectedGoals.length})
                    </div>
                    {selectedGoals.map((g) => (
                      <div
                        key={g.id}
                        className="rounded-md border border-primary/30 bg-primary/10 p-2 text-xs"
                      >
                        <div className="font-medium text-foreground">{g.title}</div>
                        <div className="mt-1 text-[10px] text-muted-foreground">
                          {g.horizon} · {g.status}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            )}
          </PanelBody>
        </Panel>
      </div>

      <TaskFormModal
        open={taskModalOpen}
        onOpenChange={setTaskModalOpen}
        editingTask={null}
        goals={goals}
        defaultDueDate={selectedDate}
        onSaved={loadData}
      />
    </div>
  );
}
