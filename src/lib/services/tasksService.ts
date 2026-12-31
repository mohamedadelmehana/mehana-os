import { addDays, format, parseISO } from 'date-fns';
import { getSupabaseClient } from '@/lib/supabase';
import type { Database, GoalCategory, TaskStatus } from '@/types/database';
import { todayDateString } from '@/lib/metrics';

export type TaskRow = Database['public']['Tables']['tasks']['Row'];
export type TaskInsert = Database['public']['Tables']['tasks']['Insert'];
export type TaskUpdate = Database['public']['Tables']['tasks']['Update'];
export type TaskTimeSummaryRow = Database['public']['Views']['task_time_summary']['Row'];
export type TimeEntryRow = Database['public']['Tables']['time_entries']['Row'];
export type DailyReviewRow = Database['public']['Tables']['daily_reviews']['Row'];
export type WeeklyReviewRow = Database['public']['Tables']['weekly_reviews']['Row'];

export async function listTasks(): Promise<TaskRow[]> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('tasks')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('due_date', { ascending: true, nullsFirst: false })
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function listTaskTimeSummaries(): Promise<TaskTimeSummaryRow[]> {
  const sb = getSupabaseClient();
  const { data, error } = await sb.from('task_time_summary').select('*');
  if (error) throw error;
  return data ?? [];
}

/**
 * Read-only query for completed or active time entries within an optional YYYY-MM-DD range.
 * Respects caller RLS (auth.uid() = user_id).
 */
export async function listTimeEntries(options?: {
  fromDate?: string;
  toDate?: string;
}): Promise<TimeEntryRow[]> {
  const sb = getSupabaseClient();
  let query = sb
    .from('time_entries')
    .select('*')
    .order('entry_date', { ascending: false })
    .order('started_at', { ascending: false });

  if (options?.fromDate) {
    query = query.gte('entry_date', options.fromDate);
  }
  if (options?.toDate) {
    query = query.lte('entry_date', options.toDate);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data ?? [];
}

export async function createTask(payload: Omit<TaskInsert, 'user_id'>): Promise<TaskRow> {
  const sb = getSupabaseClient();
  const status = payload.status ?? 'planned';
  const { data, error } = await sb
    .from('tasks')
    .insert({
      ...payload,
      status,
      completed_at: status === 'completed' ? new Date().toISOString() : null,
    })
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function updateTask(id: string, payload: TaskUpdate): Promise<TaskRow> {
  const sb = getSupabaseClient();
  const patch: TaskUpdate = { ...payload };
  if (payload.status !== undefined) {
    patch.completed_at =
      payload.status === 'completed' ? new Date().toISOString() : null;
  }
  const { data, error } = await sb
    .from('tasks')
    .update(patch)
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function setTaskStatus(id: string, status: TaskStatus): Promise<TaskRow> {
  return updateTask(id, { status });
}

export async function deleteTask(id: string): Promise<void> {
  const sb = getSupabaseClient();
  const { error } = await sb.from('tasks').delete().eq('id', id);
  if (error) throw error;
}

export async function getActiveTimer(): Promise<TimeEntryRow | null> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('time_entries')
    .select('*')
    .is('ended_at', null)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function startTaskTimer(task: Pick<TaskRow, 'id' | 'category' | 'project_id'>): Promise<TimeEntryRow> {
  const sb = getSupabaseClient();
  const now = new Date();
  const { data, error } = await sb
    .from('time_entries')
    .insert({
      task_id: task.id,
      project_id: task.project_id,
      category: task.category,
      started_at: now.toISOString(),
      ended_at: null,
      entry_date: todayDateString(now),
      source: 'timer',
    })
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function stopActiveTimer(entryId: string): Promise<TimeEntryRow> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('time_entries')
    .update({ ended_at: new Date().toISOString() })
    .eq('id', entryId)
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function addManualTimeEntry(params: {
  taskId: string;
  category: GoalCategory;
  projectId?: string | null;
  entryDate: string;
  durationMinutes: number;
  note?: string;
}): Promise<TimeEntryRow> {
  const sb = getSupabaseClient();
  const start = new Date(`${params.entryDate}T09:00:00Z`);
  const end = new Date(start.getTime() + params.durationMinutes * 60_000);
  const { data, error } = await sb
    .from('time_entries')
    .insert({
      task_id: params.taskId,
      project_id: params.projectId ?? null,
      category: params.category,
      started_at: start.toISOString(),
      ended_at: end.toISOString(),
      duration_minutes: params.durationMinutes,
      entry_date: params.entryDate,
      source: 'manual',
      note: params.note?.trim() ? params.note.trim() : null,
    })
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function getDailyReview(reviewDate: string): Promise<DailyReviewRow | null> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('daily_reviews')
    .select('*')
    .eq('review_date', reviewDate)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function upsertDailyReview(payload: {
  review_date: string;
  top_priorities: string[];
  wins: string | null;
  blockers: string | null;
  lessons_learned: string | null;
  tomorrow_focus: string | null;
  energy_level: number | null;
  focus_rating: number | null;
}): Promise<DailyReviewRow> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('daily_reviews')
    .upsert(payload, { onConflict: 'user_id,review_date' })
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function getWeeklyReview(weekStartDate: string): Promise<WeeklyReviewRow | null> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('weekly_reviews')
    .select('*')
    .eq('week_start_date', weekStartDate)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export async function upsertWeeklyReview(payload: {
  week_start_date: string;
  key_wins: string | null;
  missed_commitments: string | null;
  root_causes: string | null;
  next_week_priorities: string[];
  satisfaction_score: number | null;
}): Promise<WeeklyReviewRow> {
  const sb = getSupabaseClient();
  const weekEndDate = format(addDays(parseISO(payload.week_start_date), 6), 'yyyy-MM-dd');
  const { data, error } = await sb
    .from('weekly_reviews')
    .upsert(
      {
        ...payload,
        week_end_date: weekEndDate,
      },
      { onConflict: 'user_id,week_start_date' }
    )
    .select('*')
    .single();
  if (error) throw error;
  return data;
}
