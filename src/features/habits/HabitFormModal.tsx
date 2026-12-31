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
import { GOAL_CATEGORIES, GOAL_CATEGORY_LABELS } from '@/lib/constants';
import {
  HABIT_COLORS,
  HABIT_ICONS,
  WEEKDAY_OPTIONS,
} from '@/lib/habits';
import { habitFormSchema, type HabitFormValues } from '@/lib/schemas/phase4';
import {
  createHabit,
  updateHabit,
  type HabitRow,
} from '@/lib/services/habitsService';
import type { GoalRow } from '@/lib/services/goalsService';
import type { GoalCategory, HabitScheduleType } from '@/types/database';
import { cn } from '@/lib/utils';

interface HabitFormModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingHabit: HabitRow | null;
  goals: GoalRow[];
  todayIso: string;
  onSaved: () => Promise<void> | void;
}

export function HabitFormModal({
  open,
  onOpenChange,
  editingHabit,
  goals,
  todayIso,
  onSaved,
}: HabitFormModalProps) {
  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<HabitFormValues>({
    resolver: zodResolver(habitFormSchema),
    defaultValues: {
      name: '',
      description: '',
      category: 'personal_development',
      icon: 'repeat',
      color: '#3B82F6',
      schedule_type: 'daily',
      schedule_days: [6, 0, 1, 2, 3, 4],
      target_per_week: '4',
      daily_target: '',
      start_date: todayIso,
      goal_id: '',
    },
  });

  const scheduleType = watch('schedule_type');
  const scheduleDays = watch('schedule_days');
  const selectedIcon = watch('icon');
  const selectedColor = watch('color');

  React.useEffect(() => {
    if (!open) return;
    if (editingHabit) {
      reset({
        name: editingHabit.name,
        description: editingHabit.description ?? '',
        category: editingHabit.category,
        icon: editingHabit.icon || 'repeat',
        color: editingHabit.color || '#3B82F6',
        schedule_type: editingHabit.schedule_type,
        schedule_days:
          editingHabit.schedule_days && editingHabit.schedule_days.length > 0
            ? editingHabit.schedule_days
            : [6, 0, 1, 2, 3, 4],
        target_per_week:
          editingHabit.target_per_week !== null
            ? String(editingHabit.target_per_week)
            : '4',
        daily_target: editingHabit.daily_target ?? '',
        start_date: editingHabit.start_date,
        goal_id: editingHabit.goal_id ?? '',
      });
    } else {
      reset({
        name: '',
        description: '',
        category: 'personal_development',
        icon: 'repeat',
        color: '#3B82F6',
        schedule_type: 'daily',
        schedule_days: [6, 0, 1, 2, 3, 4],
        target_per_week: '4',
        daily_target: '',
        start_date: todayIso,
        goal_id: '',
      });
    }
  }, [open, editingHabit, todayIso, reset]);

  const toggleWeekday = (day: number) => {
    const next = scheduleDays.includes(day)
      ? scheduleDays.filter((d) => d !== day)
      : [...scheduleDays, day];
    setValue('schedule_days', next, { shouldValidate: true });
  };

  const onSubmit = async (values: HabitFormValues) => {
    try {
      const type = values.schedule_type as HabitScheduleType;
      const payload = {
        name: values.name.trim(),
        description: values.description?.trim() || null,
        category: values.category as GoalCategory,
        icon: values.icon,
        color: values.color,
        schedule_type: type,
        schedule_days: type === 'weekdays' ? [...values.schedule_days].sort((a, b) => a - b) : null,
        target_per_week:
          type === 'weekly_count' ? Number(values.target_per_week) : null,
        daily_target: values.daily_target?.trim() || null,
        start_date: values.start_date,
        goal_id: values.goal_id || null,
      };

      if (editingHabit) {
        await updateHabit(editingHabit.id, payload);
        toast.success('Habit updated');
      } else {
        await createHabit(payload);
        toast.success('Habit created');
      }
      await onSaved();
      onOpenChange(false);
    } catch (err) {
      toast.error('Unable to save habit', {
        description: err instanceof Error ? err.message : undefined,
      });
    }
  };

  return (
    <Modal open={open} onOpenChange={onOpenChange}>
      <ModalContent
        title={editingHabit ? 'Edit Habit' : 'New Habit'}
        description="Configure schedule, visual identity, and optional daily target."
        className="max-w-lg"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="habit-name">Habit Name</Label>
            <Input
              id="habit-name"
              placeholder="e.g. Deep coding practice"
              {...register('name')}
            />
            {errors.name ? (
              <p className="text-[11px] text-destructive">{errors.name.message}</p>
            ) : null}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="habit-description">Description (optional)</Label>
            <Textarea
              id="habit-description"
              placeholder="Why this habit matters or minimum completion rule..."
              className="min-h-[68px]"
              {...register('description')}
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="habit-category">Category</Label>
              <Select id="habit-category" {...register('category')}>
                {GOAL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {GOAL_CATEGORY_LABELS[c]}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="habit-start">Start Date</Label>
              <Input id="habit-start" type="date" {...register('start_date')} />
              {errors.start_date ? (
                <p className="text-[11px] text-destructive">{errors.start_date.message}</p>
              ) : null}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="habit-schedule">Frequency</Label>
              <Select id="habit-schedule" {...register('schedule_type')}>
                <option value="daily">Every day</option>
                <option value="weekdays">Selected weekdays</option>
                <option value="weekly_count">Times per week</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="habit-target">Daily Target (optional)</Label>
              <Input
                id="habit-target"
                placeholder="e.g. 45 mins, 20 pages"
                {...register('daily_target')}
              />
            </div>
          </div>

          {scheduleType === 'weekdays' ? (
            <div className="space-y-1.5">
              <Label>Scheduled Weekdays</Label>
              <div className="flex flex-wrap gap-1.5">
                {WEEKDAY_OPTIONS.map((day) => {
                  const active = scheduleDays.includes(day.value);
                  return (
                    <button
                      key={day.value}
                      type="button"
                      onClick={() => toggleWeekday(day.value)}
                      className={cn(
                        'rounded-md border px-2.5 py-1.5 text-xs font-medium transition-colors',
                        active
                          ? 'border-primary bg-primary/15 text-primary'
                          : 'border-border bg-surface text-muted-foreground hover:text-foreground'
                      )}
                      aria-pressed={active}
                    >
                      {day.short}
                    </button>
                  );
                })}
              </div>
              {errors.schedule_days ? (
                <p className="text-[11px] text-destructive">
                  {errors.schedule_days.message}
                </p>
              ) : null}
            </div>
          ) : null}

          {scheduleType === 'weekly_count' ? (
            <div className="space-y-1.5">
              <Label htmlFor="habit-weekly-count">Target Completions per Week</Label>
              <Input
                id="habit-weekly-count"
                type="number"
                min={1}
                max={7}
                step={1}
                {...register('target_per_week')}
              />
              {errors.target_per_week ? (
                <p className="text-[11px] text-destructive">
                  {errors.target_per_week.message}
                </p>
              ) : null}
            </div>
          ) : null}

          {/* Icon picker */}
          <div className="space-y-1.5">
            <Label>Icon</Label>
            <div className="grid grid-cols-8 gap-1.5">
              {HABIT_ICONS.map((item) => {
                const Icon = item.icon;
                const active = selectedIcon === item.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    title={item.label}
                    aria-label={item.label}
                    aria-pressed={active}
                    onClick={() => setValue('icon', item.key)}
                    className={cn(
                      'flex h-9 items-center justify-center rounded-md border transition-colors',
                      active
                        ? 'border-primary bg-primary/15 text-primary'
                        : 'border-border bg-surface text-muted-foreground hover:text-foreground'
                    )}
                    style={
                      active
                        ? {
                            borderColor: selectedColor,
                            color: selectedColor,
                            backgroundColor: `${selectedColor}20`,
                          }
                        : undefined
                    }
                  >
                    <Icon className="h-4 w-4" />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Color picker */}
          <div className="space-y-1.5">
            <Label>Color</Label>
            <div className="flex flex-wrap gap-2">
              {HABIT_COLORS.map((c) => {
                const active = selectedColor.toLowerCase() === c.hex.toLowerCase();
                return (
                  <button
                    key={c.hex}
                    type="button"
                    title={c.label}
                    aria-label={c.label}
                    aria-pressed={active}
                    onClick={() => setValue('color', c.hex)}
                    className={cn(
                      'h-7 w-7 rounded-full border-2 transition-transform',
                      active
                        ? 'scale-110 border-foreground'
                        : 'border-transparent opacity-80 hover:opacity-100'
                    )}
                    style={{ backgroundColor: c.hex }}
                  />
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="habit-goal">Linked Goal (optional)</Label>
            <Select id="habit-goal" {...register('goal_id')}>
              <option value="">None</option>
              {goals
                .filter((g) => g.status !== 'archived')
                .map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.title}
                  </option>
                ))}
            </Select>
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
              {editingHabit ? 'Save habit' : 'Create habit'}
            </Button>
          </div>
        </form>
      </ModalContent>
    </Modal>
  );
}
