import { getSupabaseClient } from '@/lib/supabase';
import type { Database } from '@/types/database';

export type GoalRow = Database['public']['Tables']['goals']['Row'];
export type GoalInsert = Database['public']['Tables']['goals']['Insert'];
export type GoalUpdate = Database['public']['Tables']['goals']['Update'];
export type MilestoneRow = Database['public']['Tables']['goal_milestones']['Row'];
export type MilestoneInsert = Database['public']['Tables']['goal_milestones']['Insert'];
export type ProgressLogRow = Database['public']['Tables']['goal_progress_logs']['Row'];

export async function listGoals(): Promise<GoalRow[]> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('goals')
    .select('*')
    .order('deadline', { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function listAllMilestones(): Promise<MilestoneRow[]> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('goal_milestones')
    .select('*')
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function listGoalProgressLogs(goalId: string): Promise<ProgressLogRow[]> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('goal_progress_logs')
    .select('*')
    .eq('goal_id', goalId)
    .order('recorded_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

/**
 * Batched read-only query for all goal progress logs belonging to the authenticated user.
 * Avoids N+1 queries when computing multi-goal trajectories.
 */
export async function listAllGoalProgressLogs(options?: {
  fromIso?: string;
  toIso?: string;
}): Promise<ProgressLogRow[]> {
  const sb = getSupabaseClient();
  let query = sb
    .from('goal_progress_logs')
    .select('*')
    .order('recorded_at', { ascending: true });

  if (options?.fromIso) {
    query = query.gte('recorded_at', options.fromIso);
  }
  if (options?.toIso) {
    query = query.lte('recorded_at', options.toIso);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data ?? [];
}

export async function createGoal(payload: Omit<GoalInsert, 'user_id' | 'current_value'>): Promise<GoalRow> {
  const sb = getSupabaseClient();
  const { data, error } = await sb.from('goals').insert(payload).select('*').single();
  if (error) throw error;
  return data;
}

export async function updateGoal(id: string, payload: GoalUpdate): Promise<GoalRow> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('goals')
    .update(payload)
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function deleteGoal(id: string): Promise<void> {
  const sb = getSupabaseClient();
  const { error } = await sb.from('goals').delete().eq('id', id);
  if (error) throw error;
}

export async function createMilestone(
  payload: Omit<MilestoneInsert, 'user_id'>
): Promise<MilestoneRow> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('goal_milestones')
    .insert(payload)
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function toggleMilestone(
  id: string,
  nextCompleted: boolean
): Promise<MilestoneRow> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('goal_milestones')
    .update({
      is_completed: nextCompleted,
      completed_at: nextCompleted ? new Date().toISOString() : null,
    })
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function deleteMilestone(id: string): Promise<void> {
  const sb = getSupabaseClient();
  const { error } = await sb.from('goal_milestones').delete().eq('id', id);
  if (error) throw error;
}

/**
 * Append-only ledger insert. PostgreSQL trigger atomically computes delta
 * and syncs goals.current_value.
 */
export async function logGoalProgress(
  goalId: string,
  recordedValue: number,
  note?: string
): Promise<ProgressLogRow> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('goal_progress_logs')
    .insert({
      goal_id: goalId,
      recorded_value: recordedValue,
      note: note?.trim() ? note.trim() : null,
    })
    .select('*')
    .single();
  if (error) throw error;
  return data;
}
