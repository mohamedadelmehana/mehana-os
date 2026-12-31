import { z } from 'zod';
import {
  GOAL_CATEGORIES,
  GOAL_HORIZONS,
  GOAL_STATUSES,
  PRIORITIES,
  TASK_STATUSES,
} from '@/lib/constants';

const dateStringSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format');

export const goalFormSchema = z
  .object({
    title: z.string().trim().min(1, 'Title is required').max(160),
    description: z.string().trim().max(2000).optional(),
    category: z.enum(GOAL_CATEGORIES as [string, ...string[]]),
    horizon: z.enum(GOAL_HORIZONS as [string, ...string[]]),
    priority: z.enum(PRIORITIES as [string, ...string[]]),
    status: z.enum(GOAL_STATUSES as [string, ...string[]]),
    parent_goal_id: z.string().uuid().optional().or(z.literal('')),
    target_value: z.string().trim().optional(),
    target_unit: z.string().trim().max(40).optional(),
    start_date: dateStringSchema,
    deadline: dateStringSchema,
    notes: z.string().trim().max(4000).optional(),
  })
  .refine((d) => d.deadline >= d.start_date, {
    message: 'Deadline must be on or after start date',
    path: ['deadline'],
  })
  .refine(
    (d) => {
      if (!d.target_value) return true;
      const num = Number(d.target_value);
      return Number.isFinite(num) && num > 0;
    },
    { message: 'Target value must be a positive number', path: ['target_value'] }
  );

export const milestoneFormSchema = z.object({
  title: z.string().trim().min(1, 'Milestone title is required').max(160),
  due_date: dateStringSchema.optional().or(z.literal('')),
  target_value: z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || (Number.isFinite(Number(v)) && Number(v) > 0), {
      message: 'Must be a positive number',
    }),
});

export const progressLogSchema = z.object({
  recorded_value: z
    .string()
    .trim()
    .min(1, 'Value is required')
    .refine((v) => Number.isFinite(Number(v)) && Number(v) >= 0, {
      message: 'Must be 0 or greater',
    }),
  note: z.string().trim().max(500).optional(),
});

export const taskFormSchema = z.object({
  title: z.string().trim().min(1, 'Task title is required').max(200),
  description: z.string().trim().max(2000).optional(),
  category: z.enum(GOAL_CATEGORIES as [string, ...string[]]),
  priority: z.enum(PRIORITIES as [string, ...string[]]),
  status: z.enum(TASK_STATUSES as [string, ...string[]]),
  goal_id: z.string().uuid().optional().or(z.literal('')),
  due_date: dateStringSchema.optional().or(z.literal('')),
  estimated_minutes: z
    .string()
    .trim()
    .optional()
    .refine((v) => !v || (Number.isInteger(Number(v)) && Number(v) >= 0), {
      message: 'Must be a whole number >= 0',
    }),
  scheduled_start: z.string().trim().optional(),
  scheduled_end: z.string().trim().optional(),
});

export const manualTimeEntrySchema = z.object({
  duration_minutes: z
    .string()
    .trim()
    .min(1, 'Duration is required')
    .refine((v) => Number.isInteger(Number(v)) && Number(v) > 0 && Number(v) <= 1440, {
      message: 'Enter whole minutes between 1 and 1440',
    }),
  entry_date: dateStringSchema,
  note: z.string().trim().max(400).optional(),
});

export const dailyReviewSchema = z.object({
  review_date: dateStringSchema,
  top_priorities_text: z.string().max(1000).optional(),
  wins: z.string().max(2000).optional(),
  blockers: z.string().max(2000).optional(),
  lessons_learned: z.string().max(2000).optional(),
  tomorrow_focus: z.string().max(1000).optional(),
  energy_level: z.string().optional(),
  focus_rating: z.string().optional(),
});

export const weeklyReviewSchema = z.object({
  week_start_date: dateStringSchema,
  key_wins: z.string().max(3000).optional(),
  missed_commitments: z.string().max(3000).optional(),
  root_causes: z.string().max(3000).optional(),
  next_week_priorities_text: z.string().max(1000).optional(),
  satisfaction_score: z.string().optional(),
});

export type GoalFormValues = z.infer<typeof goalFormSchema>;
export type MilestoneFormValues = z.infer<typeof milestoneFormSchema>;
export type ProgressLogValues = z.infer<typeof progressLogSchema>;
export type TaskFormValues = z.infer<typeof taskFormSchema>;
export type ManualTimeEntryValues = z.infer<typeof manualTimeEntrySchema>;
export type DailyReviewValues = z.infer<typeof dailyReviewSchema>;
export type WeeklyReviewValues = z.infer<typeof weeklyReviewSchema>;
