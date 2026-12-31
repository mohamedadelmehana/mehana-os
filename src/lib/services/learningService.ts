import { getSupabaseClient } from '@/lib/supabase';
import type { Database } from '@/types/database';

export type LearningLogRow = Database['public']['Tables']['learning_logs']['Row'];
export type LearningLogInsert = Database['public']['Tables']['learning_logs']['Insert'];
export type LearningLogUpdate = Database['public']['Tables']['learning_logs']['Update'];
export type TagRow = Database['public']['Tables']['tags']['Row'];

export interface LearningEntryWithTags extends LearningLogRow {
  tags: TagRow[];
}

export async function listTags(): Promise<TagRow[]> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('tags')
    .select('*')
    .order('name', { ascending: true });
  if (error) throw error;
  return data ?? [];
}

/**
 * Direct query for active learning logs (no join dependency on tags/learning_log_tags).
 * Used for Goal cards and summary counts so tag queries can never block or hide goal links.
 */
export async function listActiveLearningLogs(): Promise<LearningLogRow[]> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('learning_logs')
    .select('*')
    .is('archived_at', null)
    .order('entry_date', { ascending: false })
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

/**
 * Direct query for active learning logs linked to a specific goal.
 * Scoped by caller's RLS policy (auth.uid() = user_id).
 */
export async function listLearningLogsByGoal(goalId: string): Promise<LearningLogRow[]> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('learning_logs')
    .select('*')
    .eq('goal_id', goalId)
    .is('archived_at', null)
    .order('entry_date', { ascending: false })
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function listLearningEntries(): Promise<LearningEntryWithTags[]> {
  const sb = getSupabaseClient();
  const [logsRes, tagsRes, linksRes] = await Promise.all([
    sb
      .from('learning_logs')
      .select('*')
      .order('entry_date', { ascending: false })
      .order('created_at', { ascending: false }),
    sb.from('tags').select('*').order('name', { ascending: true }),
    sb.from('learning_log_tags').select('learning_log_id, tag_id'),
  ]);

  if (logsRes.error) throw logsRes.error;
  if (tagsRes.error) throw tagsRes.error;
  if (linksRes.error) throw linksRes.error;

  const tagById = new Map<string, TagRow>();
  for (const tag of tagsRes.data ?? []) {
    tagById.set(tag.id, tag);
  }

  const tagsByLog = new Map<string, TagRow[]>();
  for (const link of linksRes.data ?? []) {
    const tag = tagById.get(link.tag_id);
    if (!tag) continue;
    const arr = tagsByLog.get(link.learning_log_id) ?? [];
    arr.push(tag);
    tagsByLog.set(link.learning_log_id, arr);
  }

  return (logsRes.data ?? []).map((log) => ({
    ...log,
    tags: tagsByLog.get(log.id) ?? [],
  }));
}

function normalizeNames(names: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of names) {
    const trimmed = raw.trim().slice(0, 40);
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(trimmed);
  }
  return out;
}

async function syncLearningEntryTags(
  learningLogId: string,
  tagNames: string[]
): Promise<TagRow[]> {
  const sb = getSupabaseClient();
  const normalized = normalizeNames(tagNames);

  // Replace existing associations cleanly
  const { error: deleteError } = await sb
    .from('learning_log_tags')
    .delete()
    .eq('learning_log_id', learningLogId);
  if (deleteError) throw deleteError;

  if (normalized.length === 0) return [];

  const existingTags = await listTags();
  const existingByLower = new Map<string, TagRow>();
  for (const tag of existingTags) {
    existingByLower.set(tag.name.toLowerCase(), tag);
  }

  const resolvedTags: TagRow[] = [];
  const toCreate: string[] = [];

  for (const name of normalized) {
    const found = existingByLower.get(name.toLowerCase());
    if (found) {
      resolvedTags.push(found);
    } else {
      toCreate.push(name);
    }
  }

  if (toCreate.length > 0) {
    const { data: created, error: createError } = await sb
      .from('tags')
      .insert(toCreate.map((name) => ({ name })))
      .select('*');
    if (createError) throw createError;
    for (const tag of created ?? []) {
      resolvedTags.push(tag);
    }
  }

  if (resolvedTags.length > 0) {
    const { error: linkError } = await sb.from('learning_log_tags').insert(
      resolvedTags.map((tag) => ({
        learning_log_id: learningLogId,
        tag_id: tag.id,
      }))
    );
    if (linkError) throw linkError;
  }

  return resolvedTags;
}

export async function createLearningEntry(
  payload: Omit<LearningLogInsert, 'user_id' | 'archived_at'>,
  tagNames: string[]
): Promise<LearningEntryWithTags> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('learning_logs')
    .insert(payload)
    .select('*')
    .single();
  if (error) throw error;

  const tags = await syncLearningEntryTags(data.id, tagNames);
  return { ...data, tags };
}

export async function updateLearningEntry(
  id: string,
  payload: LearningLogUpdate,
  tagNames?: string[]
): Promise<LearningEntryWithTags> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('learning_logs')
    .update(payload)
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw error;

  let tags: TagRow[] = [];
  if (tagNames !== undefined) {
    tags = await syncLearningEntryTags(data.id, tagNames);
  } else {
    const { data: links, error: linkErr } = await sb
      .from('learning_log_tags')
      .select('tag_id')
      .eq('learning_log_id', data.id);
    if (linkErr) throw linkErr;
    if ((links ?? []).length > 0) {
      const allTags = await listTags();
      const ids = new Set((links ?? []).map((l) => l.tag_id));
      tags = allTags.filter((t) => ids.has(t.id));
    }
  }

  return { ...data, tags };
}

export async function archiveLearningEntry(id: string): Promise<LearningLogRow> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('learning_logs')
    .update({ archived_at: new Date().toISOString() })
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export async function restoreLearningEntry(id: string): Promise<LearningLogRow> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('learning_logs')
    .update({ archived_at: null })
    .eq('id', id)
    .select('*')
    .single();
  if (error) throw error;
  return data;
}

export function parseCommaSeparatedList(input: string | undefined): string[] {
  if (!input) return [];
  return normalizeNames(input.split(','));
}
