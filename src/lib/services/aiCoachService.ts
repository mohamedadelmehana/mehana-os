import { getSupabaseClient } from '@/lib/supabase';
import type { AiReportType, Database } from '@/types/database';

export type AiReportRow = Database['public']['Tables']['ai_reports']['Row'];
export type AiUsageLogRow = Database['public']['Tables']['ai_usage_logs']['Row'];

export interface AiCoachRecommendation {
  title: string;
  action: string;
  priority?: 'high' | 'medium' | 'low';
}

export interface AiCoachEvidenceRef {
  entity: string;
  label: string;
  detail: string;
}

export interface AiCoachStructuredOutput {
  headline?: string;
  summary?: string;
  key_insights?: string[];
  recommendations?: AiCoachRecommendation[];
  risks_and_blockers?: string[];
  evidence_refs?: AiCoachEvidenceRef[];
}

export interface AiWorkflowMeta {
  type: AiReportType;
  label: string;
  description: string;
  defaultRange: 'day' | 'week' | 'month';
}

export const AI_WORKFLOWS: AiWorkflowMeta[] = [
  {
    type: 'daily_analysis',
    label: 'Daily Analysis',
    description: 'Review today’s execution, focus, and habit completion.',
    defaultRange: 'day',
  },
  {
    type: 'weekly_report',
    label: 'Weekly Report',
    description: 'Summarize wins, missed commitments, and momentum.',
    defaultRange: 'week',
  },
  {
    type: 'monthly_review',
    label: 'Monthly Review',
    description: 'Deep retrospective across goals, tasks, and time spent.',
    defaultRange: 'month',
  },
  {
    type: 'goal_evaluation',
    label: 'Goal Evaluation',
    description: 'Assess active goals against deadlines and progress logs.',
    defaultRange: 'month',
  },
  {
    type: 'blocker_analysis',
    label: 'Blocker Analysis',
    description: 'Identify overdue tasks, missed habits, and friction points.',
    defaultRange: 'week',
  },
  {
    type: 'improvement_plan',
    label: 'Improvement Plan',
    description: 'Generate prioritized corrective actions for the next cycle.',
    defaultRange: 'week',
  },
  {
    type: 'task_prioritization',
    label: 'Task Prioritization',
    description: 'Rank upcoming work by goal impact and urgency.',
    defaultRange: 'day',
  },
  {
    type: 'goal_suggestions',
    label: 'Goal Suggestions',
    description: 'Propose realistic targets grounded in recent performance.',
    defaultRange: 'month',
  },
  {
    type: 'learning_analysis',
    label: 'Learning Analysis',
    description: 'Evaluate study consistency, topics, and retention.',
    defaultRange: 'month',
  },
];

export async function listAiReports(): Promise<AiReportRow[]> {
  const sb = getSupabaseClient();
  const { data, error } = await sb
    .from('ai_reports')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

export async function listAiUsageLogs(fromIso?: string): Promise<AiUsageLogRow[]> {
  const sb = getSupabaseClient();
  let query = sb
    .from('ai_usage_logs')
    .select('*')
    .order('created_at', { ascending: false });
  if (fromIso) {
    query = query.gte('created_at', fromIso);
  }
  const { data, error } = await query;
  if (error) throw error;
  return data ?? [];
}

export async function deleteAiReport(id: string): Promise<void> {
  const sb = getSupabaseClient();
  const { error } = await sb.from('ai_reports').delete().eq('id', id);
  if (error) throw error;
}

export interface AiChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

async function extractFunctionError(error: unknown): Promise<string> {
  const errObj = error as { message?: string; context?: Response };
  let detailedMessage = errObj?.message || 'Unable to invoke AI Personal Coach';
  const ctx = errObj?.context;
  if (ctx) {
    const statusLabel = typeof ctx.status === 'number' && ctx.status > 0 ? `HTTP ${ctx.status}` : '';
    try {
      const res = typeof ctx.clone === 'function' ? ctx.clone() : ctx;
      const rawText = typeof res.text === 'function' ? (await res.text()).trim() : '';
      if (rawText) {
        try {
          const body = JSON.parse(rawText) as {
            error?: string | { message?: string };
            message?: string;
            msg?: string;
            code?: string | number;
          };
          const parsed =
            typeof body?.error === 'string'
              ? body.error
              : body?.error?.message || body?.message || body?.msg || '';
          if (parsed) {
            detailedMessage = statusLabel ? `${parsed} (${statusLabel})` : parsed;
          } else {
            detailedMessage = statusLabel ? `${rawText.slice(0, 300)} (${statusLabel})` : rawText.slice(0, 300);
          }
        } catch {
          detailedMessage = statusLabel ? `${rawText.slice(0, 300)} (${statusLabel})` : rawText.slice(0, 300);
        }
      } else if (statusLabel) {
        detailedMessage = `${detailedMessage} (${statusLabel})`;
      }
    } catch {
      if (statusLabel) detailedMessage = `${detailedMessage} (${statusLabel})`;
    }
  }
  return detailedMessage;
}

export async function sendAiChatMessage(
  messages: AiChatMessage[],
  currentPage?: string
): Promise<{
  reply: string;
  model_id?: string;
}> {
  const sb = getSupabaseClient();
  const { data, error } = await sb.functions.invoke('ai-coach', {
    body: {
      mode: 'chat',
      current_page: currentPage,
      messages: messages.slice(-16),
    },
  });

  if (error) {
    throw new Error(await extractFunctionError(error));
  }
  if (data && typeof data === 'object' && 'error' in data && data.error) {
    throw new Error(String(data.error));
  }
  if (!data || typeof data !== 'object' || !('reply' in data)) {
    throw new Error('Unexpected response from AI Personal Coach');
  }
  return data as { reply: string; model_id?: string };
}

export async function generateAiReport(params: {
  reportType: AiReportType;
  periodStart: string;
  periodEnd: string;
}): Promise<AiReportRow> {
  const sb = getSupabaseClient();
  const { data, error } = await sb.functions.invoke('ai-coach', {
    body: {
      report_type: params.reportType,
      period_start: params.periodStart,
      period_end: params.periodEnd,
    },
  });

  if (error) {
    throw new Error(await extractFunctionError(error));
  }
  if (data && typeof data === 'object' && 'error' in data && data.error) {
    throw new Error(String(data.error));
  }
  if (!data || typeof data !== 'object' || !('report' in data)) {
    throw new Error('Unexpected response from AI Personal Coach');
  }
  return (data as { report: AiReportRow }).report;
}
