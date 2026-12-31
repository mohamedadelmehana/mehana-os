import { getSupabaseClient } from '@/lib/supabase';
import type { Database } from '@/types/database';

export type HabitRow = Database['public']['Tables']['habits']['Row'];
export type HabitInsert = Database['public']['Tables']['habits']['Insert'];
export type HabitUpdate = Database['public']['Tables']['habits']['Update'];
export type HabitLogRow = Database['public']['Tables']['habit_logs']['Row'];

export async function listHabits(): Promise<HabitRow[]> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('habits')
    .select('*')
    .order('archived_at', { ascending: true, nullsFirst: true })
    .order('created_at', { ascending: true });
  if (error) throw error;
  return data ?? [];
}

export async function listHabitLogs(options?: {
  fromDate?: string;
  toDate?: string;
  habitId?: string;
}): Promise<HabitLogRow[]> {
  const sb = getSupabaseClient();
  let query = sb
    .from('habit_logs')
    .select('*')
    .order('log_date', { ascending: false });

  if (options?.habitId) {
    query = query.eq('habit_id', options.habitId);
  }
  if (options?.fromDate) {
    query = query.gte('log_date', options.fromDate);
  }
  if (options?.toDate) {
    query = query.lte('log_date', options.toDate);
  }

  const { data, error } = await query;
  if (error) throw error;
  return data ?? [];
}

export async function createHabit(
  payload: Omit<HabitInsert, 'user_id' | 'archived_at'>
): Promise<HabitRow> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('habits')
    .insert(payload)
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function updateHabit(
  id: string,
  payload: HabitUpdate
): Promise<HabitRow> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('habits')
    .update(payload)
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function archiveHabit(id: string): Promise<HabitRow> {
  return updateHabit(id, { archived_at: new Date().toISOString() });
}

export async function restoreHabit(id: string): Promise<HabitRow> {
  return updateHabit(id, { archived_at: null });
}

/**
 * Records completion for a (habit_id, log_date) pair.
 * Uses upsert on the unique constraint (habit_id, log_date) so duplicate
 * completion rows can never be created.
 */
export async function completeHabitForDate(
  habitId: string,
  logDate: string,
  note?: string | null
): Promise<HabitLogRow> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('habit_logs')
    .upsert(
      {
        habit_id: habitId,
        log_date: logDate,
        completed: true,
        note: note?.trim() ? note.trim() : null,
      },
      { onConflict: 'habit_id,log_date' }
    )
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

/**
 * Undoes completion for a (habit_id, log_date) pair without affecting
 * any other historical completion records.
 */
export async function undoHabitCompletionForDate(
  habitId: string,
  logDate: string
): Promise<void> {
  const sb = getSupabaseClient();
  const { error } = await sb
    .from('habit_logs')
    .delete()
    .eq('habit_id', habitId)
    .eq('log_date', logDate);
  if (error) throw error;
}
