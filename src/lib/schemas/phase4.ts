import { z } from 'zod';
import { GOAL_CATEGORIES } from '@/lib/constants';

const dateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format');

export const habitFormSchema = z
  .object({
    name: z.string().trim().min(1, 'Habit name is required').max(120),
    description: z.string().trim().max(1000).optional(),
    category: z.enum(GOAL_CATEGORIES as [string, ...string[]]),
    icon: z.string().trim().min(1).max(40),
    color: z
      .string()
      .trim()
      .regex(/^#[0-9A-Fa-f]{6}$/, 'Select a valid color'),
    schedule_type: z.enum(['daily', 'weekdays', 'weekly_count']),
    schedule_days: z.array(z.number().int().min(0).max(6)),
    target_per_week: z.string().trim().optional(),
    daily_target: z.string().trim().max(80).optional(),
    start_date: dateStringSchema,
    goal_id: z.string().uuid().optional().or(z.literal('')),
  })
  .refine(
    (d) => d.schedule_type !== 'weekdays' || d.schedule_days.length >= 1,
    {
      message: 'Select at least one weekday',
      path: ['schedule_days'],
    }
  )
  .refine(
    (d) => {
      if (d.schedule_type !== 'weekly_count') return true;
      const num = Number(d.target_per_week);
      return Number.isInteger(num) && num >= 1 && num <= 7;
    },
    {
      message: 'Enter a whole number between 1 and 7',
      path: ['target_per_week'],
    }
  );

export const learningEntrySchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(180),
  what_learned: z.string().trim().min(1, 'Learning notes are required').max(10000),
  category: z.enum(GOAL_CATEGORIES as [string, ...string[]]).optional().or(z.literal('')),
  entry_date: dateStringSchema,
  duration_minutes: z
    .string()
    .trim()
    .optional()
    .refine(
      (v) =>
        !v || (Number.isInteger(Number(v)) && Number(v) >= 0 && Number(v) <= 1440),
      {
        message: 'Enter whole minutes between 0 and 1440',
      }
    ),
  tags_text: z.string().trim().max(400).optional(),
  technologies_text: z.string().trim().max(400).optional(),
  skills_text: z.string().trim().max(400).optional(),
  problems_solved: z.string().trim().max(3000).optional(),
  reflection: z.string().trim().max(3000).optional(),
  goal_id: z.string().uuid().optional().or(z.literal('')),
});

export type HabitFormValues = z.infer<typeof habitFormSchema>;
export type LearningEntryFormValues = z.infer<typeof learningEntrySchema>;
