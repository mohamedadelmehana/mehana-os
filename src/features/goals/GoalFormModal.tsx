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
  GOAL_HORIZONS,
  GOAL_HORIZON_LABELS,
  GOAL_STATUSES,
  GOAL_STATUS_LABELS,
  PRIORITIES,
  PRIORITY_LABELS,
} from '@/lib/constants';
import { goalFormSchema, type GoalFormValues } from '@/lib/schemas/phase3';
import {
  createGoal,
  updateGoal,
  type GoalRow,
} from '@/lib/services/goalsService';
import type {
  GoalCategory,
  GoalHorizon,
  GoalStatus,
  PriorityLevel,
} from '@/types/database';
import { todayDateString } from '@/lib/metrics';

interface GoalFormModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingGoal: GoalRow | null;
  allGoals: GoalRow[];
  onSaved: () => Promise<void> | void;
}

export function GoalFormModal({
  open,
  onOpenChange,
  editingGoal,
  allGoals,
  onSaved,
}: GoalFormModalProps) {
  const today = todayDateString();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<GoalFormValues>({
    resolver: zodResolver(goalFormSchema),
    defaultValues: {
      title: '',
      description: '',
      category: 'career_programming',
      horizon: 'yearly',
      priority: 'medium',
      status: 'planned',
      parent_goal_id: '',
      target_value: '',
      target_unit: '',
      start_date: today,
      deadline: '2027-12-31',
      notes: '',
    },
  });

  React.useEffect(() => {
    if (!open) return;
    if (editingGoal) {
      reset({
        title: editingGoal.title,
        description: editingGoal.description ?? '',
        category: editingGoal.category,
        horizon: editingGoal.horizon,
        priority: editingGoal.priority,
        status: editingGoal.status,
        parent_goal_id: editingGoal.parent_goal_id ?? '',
        target_value:
          editingGoal.target_value !== null ? String(editingGoal.target_value) : '',
        target_unit: editingGoal.target_unit ?? '',
        start_date: editingGoal.start_date,
        deadline: editingGoal.deadline,
        notes: editingGoal.notes ?? '',
      });
    } else {
      reset({
        title: '',
        description: '',
        category: 'career_programming',
        horizon: 'yearly',
        priority: 'medium',
        status: 'planned',
        parent_goal_id: '',
        target_value: '',
        target_unit: '',
        start_date: today,
        deadline: '2027-12-31',
        notes: '',
      });
    }
  }, [open, editingGoal, reset, today]);

  const parentCandidates = allGoals.filter(
    (g) => !editingGoal || g.id !== editingGoal.id
  );

  const onSubmit = async (values: GoalFormValues) => {
    try {
      const payload = {
        title: values.title,
        description: values.description?.trim() || null,
        category: values.category as GoalCategory,
        horizon: values.horizon as GoalHorizon,
        priority: values.priority as PriorityLevel,
        status: values.status as GoalStatus,
        parent_goal_id: values.parent_goal_id || null,
        target_value: values.target_value ? Number(values.target_value) : null,
        target_unit: values.target_unit?.trim() || null,
        start_date: values.start_date,
        deadline: values.deadline,
        notes: values.notes?.trim() || null,
      };

      if (editingGoal) {
        await updateGoal(editingGoal.id, payload);
        toast.success('Goal updated');
      } else {
        await createGoal(payload);
        toast.success('Goal created');
      }

      await onSaved();
      onOpenChange(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to save goal';
      toast.error('Save failed', { description: message });
    }
  };

  return (
    <Modal open={open} onOpenChange={onOpenChange}>
      <ModalContent
        title={editingGoal ? 'Edit Goal' : 'Create Goal'}
        description="Define measurable targets or milestone-based progress. Progress updates are logged append-only inside goal details."
        className="max-w-xl"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="goal-title">Title</Label>
            <Input
              id="goal-title"
              placeholder="e.g. Ship 3 production full-stack applications"
              {...register('title')}
            />
            {errors.title ? (
              <p className="text-[11px] text-destructive">{errors.title.message}</p>
            ) : null}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="goal-category">Category</Label>
              <Select id="goal-category" {...register('category')}>
                {GOAL_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {GOAL_CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="goal-horizon">Horizon</Label>
              <Select id="goal-horizon" {...register('horizon')}>
                {GOAL_HORIZONS.map((h) => (
                  <option key={h} value={h}>
                    {GOAL_HORIZON_LABELS[h]}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="goal-priority">Priority</Label>
              <Select id="goal-priority" {...register('priority')}>
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {PRIORITY_LABELS[p]}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="goal-status">Status</Label>
              <Select id="goal-status" {...register('status')}>
                {GOAL_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {GOAL_STATUS_LABELS[s]}
                  </option>
                ))}
              </Select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="goal-start">Start Date</Label>
              <Input id="goal-start" type="date" {...register('start_date')} />
              {errors.start_date ? (
                <p className="text-[11px] text-destructive">{errors.start_date.message}</p>
              ) : null}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="goal-deadline">Deadline</Label>
              <Input id="goal-deadline" type="date" {...register('deadline')} />
              {errors.deadline ? (
                <p className="text-[11px] text-destructive">{errors.deadline.message}</p>
              ) : null}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="goal-target">Measurable Target (optional)</Label>
              <Input
                id="goal-target"
                type="number"
                step="any"
                min="0"
                placeholder="e.g. 120"
                {...register('target_value')}
              />
              {errors.target_value ? (
                <p className="text-[11px] text-destructive">{errors.target_value.message}</p>
              ) : null}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="goal-unit">Unit (optional)</Label>
              <Input
                id="goal-unit"
                placeholder="hours, books, projects..."
                {...register('target_unit')}
              />
            </div>
          </div>

          {parentCandidates.length > 0 ? (
            <div className="space-y-1.5">
              <Label htmlFor="goal-parent">Parent Goal (optional)</Label>
              <Select id="goal-parent" {...register('parent_goal_id')}>
                <option value="">None (top-level)</option>
                {parentCandidates.map((g) => (
                  <option key={g.id} value={g.id}>
                    [{GOAL_HORIZON_LABELS[g.horizon]}] {g.title}
                  </option>
                ))}
              </Select>
            </div>
          ) : null}

          <div className="space-y-1.5">
            <Label htmlFor="goal-description">Description</Label>
            <Textarea
              id="goal-description"
              placeholder="Why this goal matters and what success looks like."
              {...register('description')}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="goal-notes">Personal Notes</Label>
            <Textarea
              id="goal-notes"
              placeholder="Strategy, risks, references..."
              {...register('notes')}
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
              {editingGoal ? 'Save changes' : 'Create goal'}
            </Button>
          </div>
        </form>
      </ModalContent>
    </Modal>
  );
}
