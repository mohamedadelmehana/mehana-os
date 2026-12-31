import type {
  GoalCategory,
  GoalHorizon,
  GoalStatus,
  PriorityLevel,
  TaskStatus,
  WeekStartDay,
} from '@/types/database';

export const GOAL_CATEGORY_LABELS: Record<GoalCategory, string> = {
  career_programming: 'Career & Programming',
  university_education: 'University & Education',
  english_communication: 'English & Communication',
  personal_development: 'Personal Development',
  financial: 'Financial Goals',
  health_fitness: 'Health & Fitness',
  projects_entrepreneurship: 'Projects & Entrepreneurship',
};

export const GOAL_CATEGORIES = Object.keys(GOAL_CATEGORY_LABELS) as GoalCategory[];

export const GOAL_HORIZON_LABELS: Record<GoalHorizon, string> = {
  yearly: 'Yearly',
  quarterly: 'Quarterly',
  monthly: 'Monthly',
  weekly: 'Weekly',
};

export const GOAL_HORIZONS = Object.keys(GOAL_HORIZON_LABELS) as GoalHorizon[];

export const PRIORITY_LABELS: Record<PriorityLevel, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  critical: 'Critical',
};

export const PRIORITIES: PriorityLevel[] = ['low', 'medium', 'high', 'critical'];

export const GOAL_STATUS_LABELS: Record<GoalStatus, string> = {
  planned: 'Planned',
  in_progress: 'In Progress',
  completed: 'Completed',
  paused: 'Paused',
  archived: 'Archived',
};

export const GOAL_STATUSES = Object.keys(GOAL_STATUS_LABELS) as GoalStatus[];

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  planned: 'Planned',
  in_progress: 'In Progress',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

export const TASK_STATUSES = Object.keys(TASK_STATUS_LABELS) as TaskStatus[];

export const WEEK_START_INDEX: Record<WeekStartDay, 0 | 1 | 6> = {
  sunday: 0,
  monday: 1,
  saturday: 6,
};
