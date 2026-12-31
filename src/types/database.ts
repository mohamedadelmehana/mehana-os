export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type GoalCategory =
  | 'career_programming'
  | 'university_education'
  | 'english_communication'
  | 'personal_development'
  | 'financial'
  | 'health_fitness'
  | 'projects_entrepreneurship';

export type GoalHorizon = 'yearly' | 'quarterly' | 'monthly' | 'weekly';
export type PriorityLevel = 'low' | 'medium' | 'high' | 'critical';
export type GoalStatus = 'planned' | 'in_progress' | 'completed' | 'paused' | 'archived';
export type TaskStatus = 'planned' | 'in_progress' | 'completed' | 'cancelled';
export type ProjectStatus = 'planned' | 'active' | 'on_hold' | 'completed' | 'archived';
export type HabitScheduleType = 'daily' | 'weekdays' | 'weekly_count';
export type WeekStartDay = 'saturday' | 'sunday' | 'monday';
export type TimeEntrySource = 'timer' | 'manual';
export type AiReportType =
  | 'daily_analysis'
  | 'weekly_report'
  | 'monthly_review'
  | 'goal_evaluation'
  | 'blocker_analysis'
  | 'improvement_plan'
  | 'task_prioritization'
  | 'goal_suggestions'
  | 'learning_analysis';
export type AiReportStatus = 'pending' | 'completed' | 'failed';
export type AiUsageStatus = 'ok' | 'rate_limited' | 'quota_exceeded' | 'provider_error';

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          display_name: string;
          avatar_path: string | null;
          year_focus: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          display_name?: string;
          avatar_path?: string | null;
          year_focus?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          display_name?: string;
          avatar_path?: string | null;
          year_focus?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      user_settings: {
        Row: {
          user_id: string;
          timezone: string;
          week_starts_on: WeekStartDay;
          dashboard_layout: Json;
          ai_enabled: boolean;
          ai_daily_request_limit: number;
          ai_monthly_cost_cap_usd: number;
          exclude_notes_from_ai: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          timezone?: string;
          week_starts_on?: WeekStartDay;
          dashboard_layout?: Json;
          ai_enabled?: boolean;
          ai_daily_request_limit?: number;
          ai_monthly_cost_cap_usd?: number;
          exclude_notes_from_ai?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          timezone?: string;
          week_starts_on?: WeekStartDay;
          dashboard_layout?: Json;
          ai_enabled?: boolean;
          ai_daily_request_limit?: number;
          ai_monthly_cost_cap_usd?: number;
          exclude_notes_from_ai?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      goals: {
        Row: {
          id: string;
          user_id: string;
          parent_goal_id: string | null;
          title: string;
          description: string | null;
          category: GoalCategory;
          horizon: GoalHorizon;
          priority: PriorityLevel;
          status: GoalStatus;
          target_value: number | null;
          target_unit: string | null;
          current_value: number;
          start_date: string;
          deadline: string;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          parent_goal_id?: string | null;
          title: string;
          description?: string | null;
          category: GoalCategory;
          horizon: GoalHorizon;
          priority?: PriorityLevel;
          status?: GoalStatus;
          target_value?: number | null;
          target_unit?: string | null;
          current_value?: number;
          start_date: string;
          deadline: string;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          parent_goal_id?: string | null;
          title?: string;
          description?: string | null;
          category?: GoalCategory;
          horizon?: GoalHorizon;
          priority?: PriorityLevel;
          status?: GoalStatus;
          target_value?: number | null;
          target_unit?: string | null;
          start_date?: string;
          deadline?: string;
          notes?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      goal_milestones: {
        Row: {
          id: string;
          user_id: string;
          goal_id: string;
          title: string;
          target_value: number | null;
          due_date: string | null;
          is_completed: boolean;
          completed_at: string | null;
          sort_order: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          goal_id: string;
          title: string;
          target_value?: number | null;
          due_date?: string | null;
          is_completed?: boolean;
          completed_at?: string | null;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          title?: string;
          target_value?: number | null;
          due_date?: string | null;
          is_completed?: boolean;
          completed_at?: string | null;
          sort_order?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      goal_progress_logs: {
        Row: {
          id: string;
          user_id: string;
          goal_id: string;
          recorded_value: number;
          delta: number;
          note: string | null;
          recorded_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          goal_id: string;
          recorded_value: number;
          delta?: number;
          note?: string | null;
          recorded_at?: string;
        };
        Update: never;
        Relationships: [];
      };
      projects: {
        Row: {
          id: string;
          user_id: string;
          goal_id: string | null;
          name: string;
          description: string | null;
          category: GoalCategory;
          status: ProjectStatus;
          target_date: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          goal_id?: string | null;
          name: string;
          description?: string | null;
          category: GoalCategory;
          status?: ProjectStatus;
          target_date?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          goal_id?: string | null;
          name?: string;
          description?: string | null;
          category?: GoalCategory;
          status?: ProjectStatus;
          target_date?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      tasks: {
        Row: {
          id: string;
          user_id: string;
          goal_id: string | null;
          project_id: string | null;
          title: string;
          description: string | null;
          category: GoalCategory;
          priority: PriorityLevel;
          status: TaskStatus;
          sort_order: number;
          due_date: string | null;
          scheduled_start: string | null;
          scheduled_end: string | null;
          estimated_minutes: number | null;
          completed_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          goal_id?: string | null;
          project_id?: string | null;
          title: string;
          description?: string | null;
          category: GoalCategory;
          priority?: PriorityLevel;
          status?: TaskStatus;
          sort_order?: number;
          due_date?: string | null;
          scheduled_start?: string | null;
          scheduled_end?: string | null;
          estimated_minutes?: number | null;
          completed_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          goal_id?: string | null;
          project_id?: string | null;
          title?: string;
          description?: string | null;
          category?: GoalCategory;
          priority?: PriorityLevel;
          status?: TaskStatus;
          sort_order?: number;
          due_date?: string | null;
          scheduled_start?: string | null;
          scheduled_end?: string | null;
          estimated_minutes?: number | null;
          completed_at?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      learning_logs: {
        Row: {
          id: string;
          user_id: string;
          goal_id: string | null;
          project_id: string | null;
          category: GoalCategory | null;
          entry_date: string;
          title: string;
          what_learned: string;
          technologies: string[];
          skills_acquired: string[];
          problems_solved: string | null;
          resources: Json;
          duration_minutes: number;
          reflection: string | null;
          attachment_path: string | null;
          archived_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          goal_id?: string | null;
          project_id?: string | null;
          category?: GoalCategory | null;
          entry_date: string;
          title: string;
          what_learned: string;
          technologies?: string[];
          skills_acquired?: string[];
          problems_solved?: string | null;
          resources?: Json;
          duration_minutes?: number;
          reflection?: string | null;
          attachment_path?: string | null;
          archived_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          goal_id?: string | null;
          project_id?: string | null;
          category?: GoalCategory | null;
          entry_date?: string;
          title?: string;
          what_learned?: string;
          technologies?: string[];
          skills_acquired?: string[];
          problems_solved?: string | null;
          resources?: Json;
          duration_minutes?: number;
          reflection?: string | null;
          attachment_path?: string | null;
          archived_at?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      tags: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          color: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          name: string;
          color?: string;
          created_at?: string;
        };
        Update: {
          name?: string;
          color?: string;
        };
        Relationships: [];
      };
      learning_log_tags: {
        Row: {
          user_id: string;
          learning_log_id: string;
          tag_id: string;
          created_at: string;
        };
        Insert: {
          user_id?: string;
          learning_log_id: string;
          tag_id: string;
          created_at?: string;
        };
        Update: never;
        Relationships: [];
      };
      time_entries: {
        Row: {
          id: string;
          user_id: string;
          task_id: string | null;
          project_id: string | null;
          learning_log_id: string | null;
          category: GoalCategory;
          started_at: string;
          ended_at: string | null;
          duration_minutes: number | null;
          entry_date: string;
          source: TimeEntrySource;
          note: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          task_id?: string | null;
          project_id?: string | null;
          learning_log_id?: string | null;
          category: GoalCategory;
          started_at: string;
          ended_at?: string | null;
          duration_minutes?: number | null;
          entry_date: string;
          source?: TimeEntrySource;
          note?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          task_id?: string | null;
          project_id?: string | null;
          learning_log_id?: string | null;
          category?: GoalCategory;
          started_at?: string;
          ended_at?: string | null;
          duration_minutes?: number | null;
          entry_date?: string;
          source?: TimeEntrySource;
          note?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      daily_reviews: {
        Row: {
          id: string;
          user_id: string;
          review_date: string;
          top_priorities: Json;
          wins: string | null;
          blockers: string | null;
          lessons_learned: string | null;
          tomorrow_focus: string | null;
          energy_level: number | null;
          focus_rating: number | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          review_date: string;
          top_priorities?: Json;
          wins?: string | null;
          blockers?: string | null;
          lessons_learned?: string | null;
          tomorrow_focus?: string | null;
          energy_level?: number | null;
          focus_rating?: number | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          top_priorities?: Json;
          wins?: string | null;
          blockers?: string | null;
          lessons_learned?: string | null;
          tomorrow_focus?: string | null;
          energy_level?: number | null;
          focus_rating?: number | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      weekly_reviews: {
        Row: {
          id: string;
          user_id: string;
          week_start_date: string;
          week_end_date: string;
          key_wins: string | null;
          missed_commitments: string | null;
          root_causes: string | null;
          next_week_priorities: Json;
          satisfaction_score: number | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          week_start_date: string;
          week_end_date: string;
          key_wins?: string | null;
          missed_commitments?: string | null;
          root_causes?: string | null;
          next_week_priorities?: Json;
          satisfaction_score?: number | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          key_wins?: string | null;
          missed_commitments?: string | null;
          root_causes?: string | null;
          next_week_priorities?: Json;
          satisfaction_score?: number | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      habits: {
        Row: {
          id: string;
          user_id: string;
          goal_id: string | null;
          name: string;
          description: string | null;
          category: GoalCategory;
          icon: string;
          color: string;
          daily_target: string | null;
          schedule_type: HabitScheduleType;
          schedule_days: number[] | null;
          target_per_week: number | null;
          start_date: string;
          archived_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          goal_id?: string | null;
          name: string;
          description?: string | null;
          category: GoalCategory;
          icon?: string;
          color?: string;
          daily_target?: string | null;
          schedule_type: HabitScheduleType;
          schedule_days?: number[] | null;
          target_per_week?: number | null;
          start_date: string;
          archived_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          goal_id?: string | null;
          name?: string;
          description?: string | null;
          category?: GoalCategory;
          icon?: string;
          color?: string;
          daily_target?: string | null;
          schedule_type?: HabitScheduleType;
          schedule_days?: number[] | null;
          target_per_week?: number | null;
          start_date?: string;
          archived_at?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      habit_logs: {
        Row: {
          id: string;
          user_id: string;
          habit_id: string;
          log_date: string;
          completed: boolean;
          note: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          habit_id: string;
          log_date: string;
          completed?: boolean;
          note?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          completed?: boolean;
          note?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      ai_reports: {
        Row: {
          id: string;
          user_id: string;
          report_type: AiReportType;
          status: AiReportStatus;
          period_start: string;
          period_end: string;
          model_id: string;
          schema_version: string;
          input_snapshot: Json;
          structured_output: Json | null;
          evidence_refs: Json;
          prompt_tokens: number | null;
          completion_tokens: number | null;
          total_tokens: number | null;
          estimated_cost_usd: number | null;
          error_code: string | null;
          error_message: string | null;
          created_at: string;
          completed_at: string | null;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
      ai_usage_logs: {
        Row: {
          id: string;
          user_id: string;
          report_id: string | null;
          endpoint: string;
          report_type: AiReportType;
          model_id: string;
          status: AiUsageStatus;
          input_tokens: number;
          output_tokens: number;
          estimated_cost_usd: number;
          latency_ms: number | null;
          created_at: string;
        };
        Insert: never;
        Update: never;
        Relationships: [];
      };
    };
    Views: {
      task_time_summary: {
        Row: {
          task_id: string;
          user_id: string;
          estimated_minutes: number | null;
          actual_minutes: number;
          entry_count: number;
        };
        Relationships: [];
      };
    };
    Functions: Record<string, never>;
    Enums: {
      goal_category: GoalCategory;
      goal_horizon: GoalHorizon;
      priority_level: PriorityLevel;
      goal_status: GoalStatus;
      task_status: TaskStatus;
      project_status: ProjectStatus;
      habit_schedule_type: HabitScheduleType;
      week_start_day: WeekStartDay;
      ai_report_type: AiReportType;
      ai_report_status: AiReportStatus;
      time_entry_source: TimeEntrySource;
      ai_usage_status: AiUsageStatus;
    };
    CompositeTypes: Record<string, never>;
  };
}
