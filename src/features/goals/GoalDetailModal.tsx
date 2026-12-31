import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { format } from 'date-fns';
import {
  BookOpen,
  CheckCircle2,
  Circle,
  Clock,
  Loader2,
  Plus,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { toast } from 'sonner';
import { Modal, ModalContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { ProgressBar } from '@/components/ui/form-fields';
import { Separator } from '@/components/ui/separator';
import {
  GOAL_CATEGORY_LABELS,
  GOAL_HORIZON_LABELS,
  GOAL_STATUS_LABELS,
  PRIORITY_LABELS,
} from '@/lib/constants';
import { calculateGoalProgress, formatMinutes } from '@/lib/metrics';
import {
  milestoneFormSchema,
  progressLogSchema,
  type MilestoneFormValues,
  type ProgressLogValues,
} from '@/lib/schemas/phase3';
import {
  createMilestone,
  deleteMilestone,
  listGoalProgressLogs,
  logGoalProgress,
  toggleMilestone,
  type GoalRow,
  type MilestoneRow,
  type ProgressLogRow,
} from '@/lib/services/goalsService';
import type { TaskRow } from '@/lib/services/tasksService';
import {
  listLearningLogsByGoal,
  type LearningLogRow,
} from '@/lib/services/learningService';

interface GoalDetailModalProps {
  goal: GoalRow | null;
  milestones: MilestoneRow[];
  linkedTasks: TaskRow[];
  linkedLearning?: LearningLogRow[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onChanged: () => Promise<void> | void;
}

export function GoalDetailModal({
  goal,
  milestones,
  linkedTasks,
  linkedLearning = [],
  open,
  onOpenChange,
  onChanged,
}: GoalDetailModalProps) {
  const [logs, setLogs] = React.useState<ProgressLogRow[]>([]);
  const [logsLoading, setLogsLoading] = React.useState(false);
  const [goalLearning, setGoalLearning] = React.useState<LearningLogRow[]>(linkedLearning);
  const [learningLoading, setLearningLoading] = React.useState(false);
  const [learningError, setLearningError] = React.useState<string | null>(null);

  const milestoneForm = useForm<MilestoneFormValues>({
    resolver: zodResolver(milestoneFormSchema),
    defaultValues: { title: '', due_date: '', target_value: '' },
  });

  const progressForm = useForm<ProgressLogValues>({
    resolver: zodResolver(progressLogSchema),
    defaultValues: { recorded_value: '', note: '' },
  });

  const loadLogs = React.useCallback(async (goalId: string) => {
    setLogsLoading(true);
    try {
      const rows = await listGoalProgressLogs(goalId);
      setLogs(rows);
    } catch (err) {
      toast.error('Failed to load progress history', {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setLogsLoading(false);
    }
  }, []);

  const loadLinkedLearning = React.useCallback(async (goalId: string) => {
    setLearningLoading(true);
    setLearningError(null);
    try {
      const rows = await listLearningLogsByGoal(goalId);
      setGoalLearning(rows);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Failed to load linked learning sessions';
      setLearningError(msg);
    } finally {
      setLearningLoading(false);
    }
  }, []);

  const goalId = goal?.id ?? null;
  const goalCurrentValue = goal?.current_value ?? 0;

  React.useEffect(() => {
    if (open && goalId) {
      progressForm.reset({ recorded_value: String(goalCurrentValue), note: '' });
      void loadLogs(goalId);
      void loadLinkedLearning(goalId);
    } else if (!open) {
      setLearningError(null);
    }
  }, [open, goalId, goalCurrentValue, loadLogs, loadLinkedLearning, progressForm]);

  // Keep local state in sync when parent provides non-empty initial data before fetch resolves
  React.useEffect(() => {
    if (open && goalId && linkedLearning.length > 0 && learningLoading) {
      setGoalLearning(linkedLearning);
    }
  }, [open, goalId, linkedLearning, learningLoading]);

  if (!goal) return null;

  const progress = calculateGoalProgress(goal, milestones);

  const handleAddMilestone = async (values: MilestoneFormValues) => {
    try {
      await createMilestone({
        goal_id: goal.id,
        title: values.title,
        due_date: values.due_date || null,
        target_value: values.target_value ? Number(values.target_value) : null,
        sort_order: milestones.length,
      });
      milestoneForm.reset({ title: '', due_date: '', target_value: '' });
      toast.success('Milestone added');
      await onChanged();
    } catch (err) {
      toast.error('Could not add milestone', {
        description: err instanceof Error ? err.message : undefined,
      });
    }
  };

  const handleToggleMilestone = async (m: MilestoneRow) => {
    try {
      await toggleMilestone(m.id, !m.is_completed);
      await onChanged();
    } catch (err) {
      toast.error('Could not update milestone', {
        description: err instanceof Error ? err.message : undefined,
      });
    }
  };

  const handleDeleteMilestone = async (id: string) => {
    try {
      await deleteMilestone(id);
      toast.success('Milestone removed');
      await onChanged();
    } catch (err) {
      toast.error('Could not delete milestone', {
        description: err instanceof Error ? err.message : undefined,
      });
    }
  };

  const handleLogProgress = async (values: ProgressLogValues) => {
    try {
      await logGoalProgress(goal.id, Number(values.recorded_value), values.note);
      progressForm.reset({ recorded_value: values.recorded_value, note: '' });
      toast.success('Progress logged');
      await Promise.all([loadLogs(goal.id), Promise.resolve(onChanged())]);
    } catch (err) {
      toast.error('Could not log progress', {
        description: err instanceof Error ? err.message : undefined,
      });
    }
  };

  return (
    <Modal open={open} onOpenChange={onOpenChange}>
      <ModalContent
        title={goal.title}
        description={`${GOAL_CATEGORY_LABELS[goal.category]} · ${GOAL_HORIZON_LABELS[goal.horizon]} · Due ${goal.deadline}`}
        className="max-w-2xl"
      >
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="accent">{GOAL_STATUS_LABELS[goal.status]}</Badge>
            <Badge tone="outline">{PRIORITY_LABELS[goal.priority]} priority</Badge>
            <span className="ml-auto font-mono text-xs text-muted-foreground tabular-nums">
              {progress.percent === null ? 'No target' : `${progress.percent}%`} · {progress.label}
            </span>
          </div>
          <ProgressBar value={progress.percent} />

          {goal.description ? (
            <p className="text-xs text-muted-foreground leading-relaxed">
              {goal.description}
            </p>
          ) : null}

          <Separator />

          {/* Milestones */}
          <div className="space-y-3">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Milestones ({milestones.filter((m) => m.is_completed).length}/{milestones.length})
            </h4>

            <div className="space-y-1.5">
              {milestones.length === 0 ? (
                <p className="text-xs text-muted-foreground">No milestones added yet.</p>
              ) : (
                milestones.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-2 rounded-md border border-border bg-surface px-3 py-2 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => void handleToggleMilestone(m)}
                      className="flex min-w-0 flex-1 items-center gap-2 text-left"
                    >
                      {m.is_completed ? (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-primary" />
                      ) : (
                        <Circle className="h-4 w-4 shrink-0 text-muted-foreground" />
                      )}
                      <span
                        className={
                          m.is_completed
                            ? 'truncate text-muted-foreground line-through'
                            : 'truncate text-foreground'
                        }
                      >
                        {m.title}
                      </span>
                    </button>
                    {m.due_date ? (
                      <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                        {m.due_date}
                      </span>
                    ) : null}
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 shrink-0"
                      onClick={() => void handleDeleteMilestone(m.id)}
                      aria-label="Delete milestone"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))
              )}
            </div>

            <form
              onSubmit={milestoneForm.handleSubmit(handleAddMilestone)}
              className="flex flex-col gap-2 sm:flex-row"
            >
              <Input
                placeholder="Add milestone..."
                {...milestoneForm.register('title')}
                className="flex-1"
              />
              <Input
                type="date"
                {...milestoneForm.register('due_date')}
                className="sm:w-36"
              />
              <Button
                type="submit"
                size="sm"
                variant="secondary"
                disabled={milestoneForm.formState.isSubmitting}
              >
                <Plus className="h-3.5 w-3.5" />
                Add
              </Button>
            </form>
          </div>

          <Separator />

          {/* Append-only Progress Logger */}
          <div className="space-y-3">
            <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              <TrendingUp className="h-3.5 w-3.5 text-primary" />
              Log Progress (Append-Only Ledger)
            </h4>
            <form
              onSubmit={progressForm.handleSubmit(handleLogProgress)}
              className="grid gap-2 sm:grid-cols-[120px_1fr_auto]"
            >
              <div>
                <Label htmlFor="prog-val" className="sr-only">
                  Current value
                </Label>
                <Input
                  id="prog-val"
                  type="number"
                  step="any"
                  min="0"
                  placeholder="Value"
                  {...progressForm.register('recorded_value')}
                />
              </div>
              <Input
                placeholder="Note (evidence of progress)"
                {...progressForm.register('note')}
              />
              <Button
                type="submit"
                size="sm"
                disabled={progressForm.formState.isSubmitting}
              >
                {progressForm.formState.isSubmitting ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : null}
                Record
              </Button>
            </form>
            {progressForm.formState.errors.recorded_value ? (
              <p className="text-[11px] text-destructive">
                {progressForm.formState.errors.recorded_value.message}
              </p>
            ) : null}

            <div className="max-h-40 space-y-1.5 overflow-y-auto">
              {logsLoading ? (
                <p className="text-xs text-muted-foreground">Loading history...</p>
              ) : logs.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No progress entries recorded yet.
                </p>
              ) : (
                logs.map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between gap-2 rounded-md border border-border/70 bg-surface/60 px-3 py-1.5 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-mono font-medium text-foreground tabular-nums">
                        {entry.recorded_value}
                      </span>{' '}
                      <span className="font-mono text-[11px] text-primary tabular-nums">
                        ({Number(entry.delta) >= 0 ? `+${entry.delta}` : entry.delta})
                      </span>
                      {entry.note ? (
                        <span className="ml-2 text-muted-foreground">{entry.note}</span>
                      ) : null}
                    </div>
                    <span className="shrink-0 font-mono text-[10px] text-muted-foreground">
                      {format(new Date(entry.recorded_at), 'MMM d, HH:mm')}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>

          <Separator />

          {/* Linked learning activity (read-only view; never mutates goal progress ledger) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <BookOpen className="h-3.5 w-3.5 text-primary" />
                Linked Learning Sessions ({goalLearning.length})
              </h4>
              {goalLearning.length > 0 ? (
                <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                  {formatMinutes(
                    goalLearning.reduce((acc, e) => acc + (e.duration_minutes || 0), 0)
                  )}{' '}
                  total
                </span>
              ) : null}
            </div>
            {learningLoading && goalLearning.length === 0 ? (
              <p className="text-xs text-muted-foreground">Loading linked sessions...</p>
            ) : learningError ? (
              <div className="flex items-center justify-between gap-2 rounded border border-destructive/30 bg-destructive/10 px-2.5 py-1.5 text-xs text-destructive">
                <span>{learningError}</span>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-6 px-2 text-[11px]"
                  onClick={() => void loadLinkedLearning(goal.id)}
                >
                  Retry
                </Button>
              </div>
            ) : goalLearning.length === 0 ? (
              <p className="text-xs text-muted-foreground">
                Link a session to this goal from the Learning Journal.
              </p>
            ) : (
              <ul className="max-h-44 space-y-1 overflow-y-auto">
                {goalLearning.map((entry) => (
                  <li
                    key={entry.id}
                    className="flex items-center justify-between gap-2 rounded border border-border/60 bg-surface px-2.5 py-1.5 text-xs"
                  >
                    <span className="min-w-0 truncate text-foreground">{entry.title}</span>
                    <span className="flex shrink-0 items-center gap-2 font-mono text-[10px] text-muted-foreground tabular-nums">
                      {entry.duration_minutes > 0 ? (
                        <span className="inline-flex items-center gap-0.5">
                          <Clock className="h-3 w-3" />
                          {formatMinutes(entry.duration_minutes)}
                        </span>
                      ) : null}
                      <span>{entry.entry_date}</span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <Separator />

          {/* Linked tasks & notes */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Linked Tasks ({linkedTasks.length})
              </h4>
              {linkedTasks.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Link tasks to this goal from Daily Execution.
                </p>
              ) : (
                <ul className="space-y-1">
                  {linkedTasks.slice(0, 5).map((t) => (
                    <li
                      key={t.id}
                      className="flex items-center justify-between rounded border border-border/60 bg-surface px-2.5 py-1 text-xs"
                    >
                      <span className="truncate">{t.title}</span>
                      <Badge tone="outline">{t.status}</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="space-y-1.5">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Personal Notes
              </h4>
              <p className="whitespace-pre-wrap text-xs text-muted-foreground leading-relaxed">
                {goal.notes || 'No personal notes added.'}
              </p>
            </div>
          </div>
        </div>
      </ModalContent>
    </Modal>
  );
}
