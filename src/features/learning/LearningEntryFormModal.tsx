import * as React from 'react';
import { useForm, type FieldErrors } from 'react-hook-form';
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
  learningEntrySchema,
  type LearningEntryFormValues,
} from '@/lib/schemas/phase4';
import {
  createLearningEntry,
  parseCommaSeparatedList,
  updateLearningEntry,
  type LearningEntryWithTags,
} from '@/lib/services/learningService';
import type { GoalRow } from '@/lib/services/goalsService';
import type { GoalCategory } from '@/types/database';

interface LearningEntryFormModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingEntry: LearningEntryWithTags | null;
  goals: GoalRow[];
  todayIso: string;
  onSaved: () => Promise<void> | void;
}

const FIELD_LABELS: Record<keyof LearningEntryFormValues, string> = {
  title: 'Title',
  what_learned: 'What I Learned / Notes',
  category: 'Category / Topic',
  entry_date: 'Date',
  duration_minutes: 'Duration',
  tags_text: 'Tags',
  technologies_text: 'Technologies',
  skills_text: 'Skills Acquired',
  problems_solved: 'Challenges / Problems Solved',
  reflection: 'Reflection / Next Steps',
  goal_id: 'Linked Goal',
};

export function LearningEntryFormModal({
  open,
  onOpenChange,
  editingEntry,
  goals,
  todayIso,
  onSaved,
}: LearningEntryFormModalProps) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<LearningEntryFormValues>({
    resolver: zodResolver(learningEntrySchema),
    defaultValues: {
      title: '',
      what_learned: '',
      category: '',
      entry_date: todayIso,
      duration_minutes: '',
      tags_text: '',
      technologies_text: '',
      skills_text: '',
      problems_solved: '',
      reflection: '',
      goal_id: '',
    },
  });

  React.useEffect(() => {
    if (!open) return;
    if (editingEntry) {
      reset({
        title: editingEntry.title,
        what_learned: editingEntry.what_learned,
        category: editingEntry.category ?? '',
        entry_date: editingEntry.entry_date,
        duration_minutes:
          editingEntry.duration_minutes > 0
            ? String(editingEntry.duration_minutes)
            : '',
        tags_text: editingEntry.tags.map((t) => t.name).join(', '),
        technologies_text: editingEntry.technologies.join(', '),
        skills_text: editingEntry.skills_acquired.join(', '),
        problems_solved: editingEntry.problems_solved ?? '',
        reflection: editingEntry.reflection ?? '',
        goal_id: editingEntry.goal_id ?? '',
      });
    } else {
      reset({
        title: '',
        what_learned: '',
        category: '',
        entry_date: todayIso,
        duration_minutes: '',
        tags_text: '',
        technologies_text: '',
        skills_text: '',
        problems_solved: '',
        reflection: '',
        goal_id: '',
      });
    }
  }, [open, editingEntry, todayIso, reset]);

  const onSubmit = async (values: LearningEntryFormValues) => {
    try {
      const payload = {
        title: values.title.trim(),
        what_learned: values.what_learned.trim(),
        category: (values.category || null) as GoalCategory | null,
        entry_date: values.entry_date,
        duration_minutes: values.duration_minutes
          ? Number(values.duration_minutes)
          : 0,
        technologies: parseCommaSeparatedList(values.technologies_text),
        skills_acquired: parseCommaSeparatedList(values.skills_text),
        problems_solved: values.problems_solved?.trim() || null,
        reflection: values.reflection?.trim() || null,
        goal_id: values.goal_id || null,
      };
      const tagNames = parseCommaSeparatedList(values.tags_text);

      if (editingEntry) {
        await updateLearningEntry(editingEntry.id, payload, tagNames);
        toast.success('Journal entry updated');
      } else {
        await createLearningEntry(payload, tagNames);
        toast.success('Journal entry saved');
      }
      await onSaved();
      onOpenChange(false);
    } catch (err) {
      toast.error('Unable to save journal entry', {
        description: err instanceof Error ? err.message : undefined,
      });
    }
  };

  const onInvalid = (formErrors: FieldErrors<LearningEntryFormValues>) => {
    const firstKey = Object.keys(formErrors)[0] as
      | keyof LearningEntryFormValues
      | undefined;
    if (!firstKey) {
      toast.error('Please review the highlighted fields before saving');
      return;
    }
    const label = FIELD_LABELS[firstKey] ?? firstKey;
    const message = formErrors[firstKey]?.message || 'Invalid value';
    toast.error('Please fix the form before saving', {
      description: `${label}: ${message}`,
    });
  };

  return (
    <Modal open={open} onOpenChange={onOpenChange}>
      <ModalContent
        title={editingEntry ? 'Edit Learning Entry' : 'New Learning Entry'}
        description="Capture concepts, takeaways, tags, and time invested."
        className="max-w-2xl"
      >
        <form onSubmit={handleSubmit(onSubmit, onInvalid)} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="learn-title">Title</Label>
            <Input
              id="learn-title"
              placeholder="e.g. PostgreSQL RLS policies & composite foreign keys"
              {...register('title')}
            />
            {errors.title ? (
              <p className="text-[11px] text-destructive">{errors.title.message}</p>
            ) : null}
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="learn-date">Date</Label>
              <Input id="learn-date" type="date" {...register('entry_date')} />
              {errors.entry_date ? (
                <p className="text-[11px] text-destructive">
                  {errors.entry_date.message}
                </p>
              ) : null}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="learn-category">Category / Topic</Label>
              <Select id="learn-category" {...register('category')}>
                <option value="">General</option>
                {GOAL_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {GOAL_CATEGORY_LABELS[c]}
                  </option>
                ))}
              </Select>
              {errors.category ? (
                <p className="text-[11px] text-destructive">{errors.category.message}</p>
              ) : null}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="learn-duration">Duration (min, optional)</Label>
              <Input
                id="learn-duration"
                type="number"
                min={0}
                max={1440}
                step={5}
                placeholder="e.g. 60"
                {...register('duration_minutes')}
              />
              {errors.duration_minutes ? (
                <p className="text-[11px] text-destructive">
                  {errors.duration_minutes.message}
                </p>
              ) : null}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="learn-content">What I Learned / Notes</Label>
            <Textarea
              id="learn-content"
              className="min-h-[140px]"
              placeholder="Write down the core ideas, examples, mental models, or snippets..."
              {...register('what_learned')}
            />
            {errors.what_learned ? (
              <p className="text-[11px] text-destructive">
                {errors.what_learned.message}
              </p>
            ) : null}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="learn-tags">Tags (comma-separated)</Label>
              <Input
                id="learn-tags"
                placeholder="e.g. postgres, security, rls"
                {...register('tags_text')}
              />
              {errors.tags_text ? (
                <p className="text-[11px] text-destructive">{errors.tags_text.message}</p>
              ) : null}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="learn-goal">Linked Goal (optional)</Label>
              <Select id="learn-goal" {...register('goal_id')}>
                <option value="">None</option>
                {goals
                  .filter((g) => g.status !== 'archived')
                  .map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title}
                    </option>
                  ))}
              </Select>
              {errors.goal_id ? (
                <p className="text-[11px] text-destructive">{errors.goal_id.message}</p>
              ) : null}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="learn-tech">Technologies (optional)</Label>
              <Input
                id="learn-tech"
                placeholder="e.g. React, TypeScript, SQL"
                {...register('technologies_text')}
              />
              {errors.technologies_text ? (
                <p className="text-[11px] text-destructive">
                  {errors.technologies_text.message}
                </p>
              ) : null}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="learn-skills">Skills Acquired (optional)</Label>
              <Input
                id="learn-skills"
                placeholder="e.g. Schema design, Debugging"
                {...register('skills_text')}
              />
              {errors.skills_text ? (
                <p className="text-[11px] text-destructive">{errors.skills_text.message}</p>
              ) : null}
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="learn-problems">Challenges / Problems Solved (optional)</Label>
              <Textarea
                id="learn-problems"
                className="min-h-[72px]"
                placeholder="Any challenge, blocker, or tricky bug you worked through..."
                {...register('problems_solved')}
              />
              {errors.problems_solved ? (
                <p className="text-[11px] text-destructive">
                  {errors.problems_solved.message}
                </p>
              ) : null}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="learn-reflection">Reflection / Next Steps (optional)</Label>
              <Textarea
                id="learn-reflection"
                className="min-h-[72px]"
                placeholder="Key takeaways and next steps to apply what you learned..."
                {...register('reflection')}
              />
              {errors.reflection ? (
                <p className="text-[11px] text-destructive">{errors.reflection.message}</p>
              ) : null}
            </div>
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
              {editingEntry ? 'Save changes' : 'Save entry'}
            </Button>
          </div>
        </form>
      </ModalContent>
    </Modal>
  );
}
