import * as React from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Modal, ModalContent } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, Textarea } from '@/components/ui/form-fields';
import {
  GOAL_CATEGORIES,
  GOAL_CATEGORY_LABELS,
  PRIORITIES,
  PRIORITY_LABELS,
  TASK_STATUSES,
  TASK_STATUS_LABELS,
} from '@/lib/constants';
import { taskFormSchema, type TaskFormValues } from '@/lib/schemas/phase3';
import {
  createTask,
  updateTask,
  type TaskRow,
} from '@/lib/services/tasksService';
import type { GoalRow } from '@/lib/services/goalsService';
import type { GoalCategory, PriorityLevel, TaskStatus } from '@/types/database';
import { todayDateString } from '@/lib/metrics';

interface TaskFormModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingTask: TaskRow | null;
  goals: GoalRow[];
  defaultDueDate?: string;
  onSaved: () => Promise<void> | void;
}

function toLocalDateTimeInput(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function TaskFormModal({
  open,
  onOpenChange,
  editingTask,
  goals,
  defaultDueDate,
  onSaved,
}: TaskFormModalProps) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<TaskFormValues>({
    resolver: zodResolver(taskFormSchema),
    defaultValues: {
      title: '',
      description: '',
      category: 'career_programming',
      priority: 'medium',
      status: 'planned',
      goal_id: '',
      due_date: todayDateString(),
      estimated_minutes: '',
      scheduled_start: '',
      scheduled_end: '',
    },
  });

  React.useEffect(() => {
    if (!open) return;
    if (editingTask) {
      reset({
        title: editingTask.title,
        description: editingTask.description ?? '',
        category: editingTask.category,
        priority: editingTask.priority,
        status: editingTask.status,
        goal_id: editingTask.goal_id ?? '',
        due_date: editingTask.due_date ?? '',
        estimated_minutes:
          editingTask.estimated_minutes !== null
            ? String(editingTask.estimated_minutes)
            : '',
        scheduled_start: toLocalDateTimeInput(editingTask.scheduled_start),
        scheduled_end: toLocalDateTimeInput(editingTask.scheduled_end),
      });
    } else {
      reset({
        title: '',
        description: '',
        category: 'career_programming',
        priority: 'medium',
        status: 'planned',
        goal_id: '',
        due_date: defaultDueDate ?? todayDateString(),
        estimated_minutes: '',
        scheduled_start: '',
        scheduled_end: '',
      });
    }
  }, [open, editingTask, defaultDueDate, reset]);

  const onSubmit = async (values: TaskFormValues) => {
    try {
      const startIso = values.scheduled_start
        ? new Date(values.scheduled_start).toISOString()
        : null;
      const endIso = values.scheduled_end
        ? new Date(values.scheduled_end).toISOString()
        : null;

      if (endIso && (!startIso || endIso <= startIso)) {
        toast.error('Scheduled end must be after scheduled start');
        return;
      }

      const payload = {
        title: values.title,
        description: values.description?.trim() || null,
        category: values.category as GoalCategory,
        priority: values.priority as PriorityLevel,
        status: values.status as TaskStatus,
        goal_id: values.goal_id || null,
        due_date: values.due_date || null,
        estimated_minutes: values.estimated_minutes
          ? Number(values.estimated_minutes)
          : null,
        scheduled_start: startIso,
        scheduled_end: endIso,
      };

      if (editingTask) {
        await updateTask(editingTask.id, payload);
        toast.success('Task updated');
      } else {
        await createTask(payload);
        toast.success('Task created');
      }
      await onSaved();
      onOpenChange(false);
    } catch (err) {
      toast.error('Unable to save task', {
        description: err instanceof Error ? err.message : undefined,
      });
    }
  };

  return (
    <Modal open={open} onOpenChange={onOpenChange}>
      <ModalContent
        title={editingTask ? 'Edit Task' : 'New Task'}
        description="Track estimates and link tasks to your goals. Actual time is recorded via time entries."
        className="max-w-lg"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="task-title">Title</Label>
            <Input
              id="task-title"
              placeholder="e.g. Complete TypeScript generics lesson"
              {...register('title')}
            />
            {errors.title ? (
              <p className="text-[11px] text-destructive">{errors.title.message}</p>
            ) : null}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="task-category">Category</Label>
              <Select id="task-category" {...register('category')}>
                {GOAL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {GOAL_CATEGORY_LABELS[c]}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="task-priority">Priority</Label>
              <Select id="task-priority" {...register('priority')}>
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {PRIORITY_LABELS[p]}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="task-status">Status</Label>
              <Select id="task-status" {...register('status')}>
                {TASK_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {TASK_STATUS_LABELS[s]}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="task-due">Due Date</Label>
              <Input id="task-due" type="date" {...register('due_date')} />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="task-est">Estimated Minutes</Label>
              <Input
                id="task-est"
                type="number"
                min="0"
                step="5"
                placeholder="e.g. 45"
                {...register('estimated_minutes')}
              />
              {errors.estimated_minutes ? (
                <p className="text-[11px] text-destructive">
                  {errors.estimated_minutes.message}
                </p>
              ) : null}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="task-goal">Linked Goal (optional)</Label>
              <Select id="task-goal" {...register('goal_id')}>
                <option value="">None</option>
                {goals.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.title}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="task-start">Scheduled Start (optional)</Label>
              <Input
                id="task-start"
                type="datetime-local"
                {...register('scheduled_start')}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="task-end">Scheduled End (optional)</Label>
              <Input
                id="task-end"
                type="datetime-local"
                {...register('scheduled_end')}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="task-desc">Notes / Details</Label>
            <Textarea
              id="task-desc"
              placeholder="Context or acceptance criteria..."
              {...register('description')}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              {editingTask ? 'Save task' : 'Create task'}
            </Button>
          </div>
        </form>
      </ModalContent>
    </Modal>
  );
}
