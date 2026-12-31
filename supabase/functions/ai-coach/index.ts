// MEHANA OS 2027 — Phase 6: AI Personal Coach Edge Function
// Secure server-side endpoint calling Groq API (OpenAI-compatible Chat Completions).
// Deploy with:
//   npx.cmd supabase secrets set GROQ_API_KEY=...
//   npx.cmd supabase functions deploy ai-coach
//
// Security guarantees:
// - Never trusts client-supplied user_id; derives identity from verified JWT.
// - GROQ_API_KEY and SUPABASE_SERVICE_ROLE_KEY stay strictly server-side.
// - Enforces user_settings.ai_enabled, daily request limit, and monthly cost cap.
// - Respects user_settings.exclude_notes_from_ai.
// - Persists immutable ai_reports and append-only ai_usage_logs server-side.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.47.10';

const REPORT_TYPES = new Set([
  'daily_analysis',
  'weekly_report',
  'monthly_review',
  'goal_evaluation',
  'blocker_analysis',
  'improvement_plan',
  'task_prioritization',
  'goal_suggestions',
  'learning_analysis',
]);

const DEFAULT_BASE_URL = (Deno.env.get('GROQ_BASE_URL') || 'https://api.groq.com/openai/v1').replace(/\/+$/, '');
const DEFAULT_MODEL = Deno.env.get('GROQ_MODEL') || 'openai/gpt-oss-120b';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
}

function estimateCostUsd(inputTokens: number, outputTokens: number): number {
  // Conservative pricing approximation (USD per 1M tokens)
  const inputRate = 0.15 / 1_000_000;
  const outputRate = 0.6 / 1_000_000;
  return Number((inputTokens * inputRate + outputTokens * outputRate).toFixed(6));
}

function isoDateOffset(base: Date, daysOffset: number): string {
  const d = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate() + daysOffset));
  return d.toISOString().slice(0, 10);
}

interface IncomingChatMessage {
  role?: string;
  content?: string;
}

function sanitizeChatMessages(raw: unknown): Array<{ role: 'user' | 'assistant'; content: string }> {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((m): m is IncomingChatMessage => Boolean(m && typeof m === 'object'))
    .map((m) => ({
      role: m.role === 'assistant' ? 'assistant' : 'user',
      content: typeof m.content === 'string' ? m.content.trim().slice(0, 4000) : '',
    }))
    .filter((m) => m.content.length > 0 && (m.role === 'user' || m.role === 'assistant'))
    .slice(-16);
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const apiKey = Deno.env.get('GROQ_API_KEY');

  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return jsonResponse({ error: 'Server Supabase configuration missing' }, 500);
  }

  const authHeader = req.headers.get('Authorization');
  if (!authHeader) {
    return jsonResponse({ error: 'Missing Authorization header' }, 401);
  }

  // Verify caller JWT strictly via Supabase Auth
  const authClient = createClient(supabaseUrl, anonKey, {
    global: { headers: { Authorization: authHeader } },
  });
  const {
    data: { user },
    error: authError,
  } = await authClient.auth.getUser();

  if (authError || !user) {
    return jsonResponse({ error: 'Unauthorized' }, 401);
  }

  let body: {
    mode?: string;
    messages?: unknown;
    current_page?: string;
    report_type?: string;
    period_start?: string;
    period_end?: string;
  };
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body' }, 400);
  }

  const isChatMode = body.mode === 'chat';
  const chatMessages = isChatMode ? sanitizeChatMessages(body.messages) : [];

  const reportType = isChatMode ? 'daily_analysis' : (body.report_type ?? '');
  const periodStart = body.period_start ?? '';
  const periodEnd = body.period_end ?? '';
  const dateRe = /^\d{4}-\d{2}-\d{2}$/;

  if (isChatMode) {
    if (chatMessages.length === 0 || chatMessages[chatMessages.length - 1].role !== 'user') {
      return jsonResponse({ error: 'Please provide a user message.' }, 400);
    }
  } else {
    if (!REPORT_TYPES.has(reportType)) {
      return jsonResponse({ error: 'Invalid report_type' }, 400);
    }
    if (!dateRe.test(periodStart) || !dateRe.test(periodEnd) || periodEnd < periodStart) {
      return jsonResponse({ error: 'Invalid period_start / period_end dates' }, 400);
    }
  }

  // Server-side admin client ONLY used after JWT verification, always scoped to user.id
  const admin = createClient(supabaseUrl, serviceRoleKey);

  // Load user guardrails
  const { data: settings } = await admin
    .from('user_settings')
    .select(
      'ai_enabled, ai_daily_request_limit, ai_monthly_cost_cap_usd, exclude_notes_from_ai, timezone'
    )
    .eq('user_id', user.id)
    .maybeSingle();

  const aiEnabled = settings?.ai_enabled ?? true;
  const dailyLimit = settings?.ai_daily_request_limit ?? 20;
  const monthlyCap = Number(settings?.ai_monthly_cost_cap_usd ?? 10);
  const excludeNotes = settings?.exclude_notes_from_ai ?? false;

  if (!aiEnabled) {
    return jsonResponse({ error: 'AI Personal Coach is disabled in your settings.' }, 403);
  }

  // Enforce daily request limit & monthly cost cap from ai_usage_logs
  const now = new Date();
  const dayStartIso = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())
  ).toISOString();
  const monthStartIso = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)
  ).toISOString();

  const [{ count: todayCount }, { data: monthUsage }] = await Promise.all([
    admin
      .from('ai_usage_logs')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .gte('created_at', dayStartIso),
    admin
      .from('ai_usage_logs')
      .select('estimated_cost_usd')
      .eq('user_id', user.id)
      .gte('created_at', monthStartIso),
  ]);

  if ((todayCount ?? 0) >= dailyLimit) {
    await admin.from('ai_usage_logs').insert({
      user_id: user.id,
      report_type: reportType,
      model_id: DEFAULT_MODEL,
      status: 'rate_limited',
      input_tokens: 0,
      output_tokens: 0,
      estimated_cost_usd: 0,
    });
    return jsonResponse(
      { error: `Daily AI request limit reached (${dailyLimit}/day).` },
      429
    );
  }

  const monthSpend = (monthUsage ?? []).reduce(
    (acc, r) => acc + Number(r.estimated_cost_usd ?? 0),
    0
  );
  if (monthSpend >= monthlyCap) {
    await admin.from('ai_usage_logs').insert({
      user_id: user.id,
      report_type: reportType,
      model_id: DEFAULT_MODEL,
      status: 'quota_exceeded',
      input_tokens: 0,
      output_tokens: 0,
      estimated_cost_usd: 0,
    });
    return jsonResponse(
      { error: `Monthly AI cost cap reached ($${monthlyCap.toFixed(2)}).` },
      429
    );
  }

  if (!apiKey) {
    return jsonResponse(
      {
        error:
          'GROQ_API_KEY is not configured in Supabase Edge Function secrets. Set it via `npx.cmd supabase secrets set GROQ_API_KEY=...` and deploy `ai-coach`.',
      },
      503
    );
  }

  // Interactive floating chat mode
  if (isChatMode) {
    const todayStr = isoDateOffset(now, 0);
    const past14Str = isoDateOffset(now, -14);
    const next7Str = isoDateOffset(now, 7);

    const [goalsRes, tasksRes, learningRes, habitsRes, habitLogsRes, timeRes] =
      await Promise.all([
        admin
          .from('goals')
          .select('id, title, category, horizon, status, target_value, current_value, target_unit, deadline' + (excludeNotes ? '' : ', notes'))
          .eq('user_id', user.id)
          .neq('status', 'archived')
          .limit(40),
        admin
          .from('tasks')
          .select('id, title, category, priority, status, due_date, estimated_minutes' + (excludeNotes ? '' : ', description'))
          .eq('user_id', user.id)
          .gte('due_date', past14Str)
          .lte('due_date', next7Str)
          .neq('status', 'cancelled')
          .order('due_date', { ascending: true })
          .limit(60),
        admin
          .from('learning_logs')
          .select('id, title, category, entry_date, duration_minutes' + (excludeNotes ? '' : ', what_learned'))
          .eq('user_id', user.id)
          .is('archived_at', null)
          .gte('entry_date', past14Str)
          .lte('entry_date', todayStr)
          .order('entry_date', { ascending: false })
          .limit(25),
        admin
          .from('habits')
          .select('id, name, category, schedule_type, target_per_week')
          .eq('user_id', user.id)
          .is('archived_at', null)
          .limit(30),
        admin
          .from('habit_logs')
          .select('habit_id, log_date, completed')
          .eq('user_id', user.id)
          .gte('log_date', past14Str)
          .lte('log_date', todayStr)
          .limit(200),
        admin
          .from('time_entries')
          .select('category, entry_date, duration_minutes')
          .eq('user_id', user.id)
          .gte('entry_date', past14Str)
          .lte('entry_date', todayStr)
          .limit(100),
      ]);

    const currentPage =
      typeof body.current_page === 'string'
        ? body.current_page.trim().slice(0, 80)
        : undefined;

    const contextSnapshot = {
      today: todayStr,
      timezone: settings?.timezone ?? 'Africa/Cairo',
      current_page: currentPage ?? '/',
      window: { from: past14Str, to: next7Str },
      exclude_notes_from_ai: excludeNotes,
      goals: goalsRes.data ?? [],
      tasks: tasksRes.data ?? [],
      learning_logs: learningRes.data ?? [],
      habits: habitsRes.data ?? [],
      habit_logs: habitLogsRes.data ?? [],
      time_entries: timeRes.data ?? [],
    };

    const chatSystemPrompt = [
      'You are MEHANA OS AI Personal Coach, a practical and concise productivity coach embedded inside the user’s personal dashboard.',
      'Always reply in the SAME language the user uses (if Arabic, reply in clear natural Arabic; if English, reply in English).',
      'Ground all statements about the user’s goals, tasks, habits, learning logs, and time ONLY in the provided JSON snapshot. Never fabricate numbers, tasks, or goals.',
      'Keep replies focused, well-structured, and actionable with short paragraphs or bullet points.',
      'User workspace snapshot:',
      JSON.stringify(contextSnapshot),
    ].join('\n');

    const startedAt = Date.now();
    try {
      const aiRes = await fetch(`${DEFAULT_BASE_URL}/chat/completions`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model: DEFAULT_MODEL,
          messages: [
            { role: 'system', content: chatSystemPrompt },
            ...chatMessages,
          ],
          temperature: 0.4,
        }),
      });

      const latencyMs = Date.now() - startedAt;
      if (!aiRes.ok) {
        const errText = await aiRes.text();
        await admin.from('ai_usage_logs').insert({
          user_id: user.id,
          endpoint: 'ai-coach-chat',
          report_type: 'daily_analysis',
          model_id: DEFAULT_MODEL,
          status: 'provider_error',
          input_tokens: 0,
          output_tokens: 0,
          estimated_cost_usd: 0,
          latency_ms: latencyMs,
        });
        let providerMessage = `AI provider returned HTTP ${aiRes.status}`;
        try {
          const errJson = JSON.parse(errText) as { error?: { message?: string }; message?: string };
          if (errJson?.error?.message) {
            providerMessage = `Groq API error (${aiRes.status}): ${errJson.error.message}`;
          } else if (errJson?.message) {
            providerMessage = `Groq API error (${aiRes.status}): ${errJson.message}`;
          }
        } catch {
          if (errText.trim()) {
            providerMessage = `Groq API error (${aiRes.status}): ${errText.trim().slice(0, 200)}`;
          }
        }
        return jsonResponse({ error: providerMessage }, 502);
      }

      const aiJson = await aiRes.json();
      const reply = String(aiJson.choices?.[0]?.message?.content ?? '').trim();
      const inputTokens = Number(aiJson.usage?.prompt_tokens ?? aiJson.usage?.input_tokens ?? 0);
      const outputTokens = Number(aiJson.usage?.completion_tokens ?? aiJson.usage?.output_tokens ?? 0);
      const costUsd = estimateCostUsd(inputTokens, outputTokens);

      await admin.from('ai_usage_logs').insert({
        user_id: user.id,
        endpoint: 'ai-coach-chat',
        report_type: 'daily_analysis',
        model_id: DEFAULT_MODEL,
        status: 'ok',
        input_tokens: inputTokens,
        output_tokens: outputTokens,
        estimated_cost_usd: costUsd,
        latency_ms: latencyMs,
      });

      return jsonResponse(
        {
          reply: reply || 'لم يتم استلام رد من المساعد. حاول مرة أخرى.',
          model_id: DEFAULT_MODEL,
          usage: { input_tokens: inputTokens, output_tokens: outputTokens },
        },
        200
      );
    } catch (err) {
      const latencyMs = Date.now() - startedAt;
      const message = err instanceof Error ? err.message : 'Unexpected provider error';
      await admin.from('ai_usage_logs').insert({
        user_id: user.id,
        endpoint: 'ai-coach-chat',
        report_type: 'daily_analysis',
        model_id: DEFAULT_MODEL,
        status: 'provider_error',
        input_tokens: 0,
        output_tokens: 0,
        estimated_cost_usd: 0,
        latency_ms: latencyMs,
      });
      return jsonResponse({ error: message }, 500);
    }
  }

  // Gather scoped user snapshot (respecting exclude_notes_from_ai)
  const [goalsRes, tasksRes, learningRes, habitsRes, habitLogsRes, timeRes] =
    await Promise.all([
      admin
        .from('goals')
        .select('id, title, category, horizon, status, target_value, current_value, target_unit, deadline' + (excludeNotes ? '' : ', notes'))
        .eq('user_id', user.id)
        .neq('status', 'archived'),
      admin
        .from('tasks')
        .select('id, title, category, priority, status, due_date, estimated_minutes' + (excludeNotes ? '' : ', description'))
        .eq('user_id', user.id)
        .gte('due_date', periodStart)
        .lte('due_date', periodEnd)
        .neq('status', 'cancelled'),
      admin
        .from('learning_logs')
        .select('id, title, category, entry_date, duration_minutes' + (excludeNotes ? '' : ', what_learned, problems_solved, reflection'))
        .eq('user_id', user.id)
        .is('archived_at', null)
        .gte('entry_date', periodStart)
        .lte('entry_date', periodEnd),
      admin
        .from('habits')
        .select('id, name, category, schedule_type, target_per_week')
        .eq('user_id', user.id)
        .is('archived_at', null),
      admin
        .from('habit_logs')
        .select('habit_id, log_date, completed')
        .eq('user_id', user.id)
        .gte('log_date', periodStart)
        .lte('log_date', periodEnd),
      admin
        .from('time_entries')
        .select('category, entry_date, duration_minutes')
        .eq('user_id', user.id)
        .gte('entry_date', periodStart)
        .lte('entry_date', periodEnd),
    ]);

  const inputSnapshot = {
    report_type: reportType,
    period_start: periodStart,
    period_end: periodEnd,
    exclude_notes_from_ai: excludeNotes,
    goals: goalsRes.data ?? [],
    tasks: tasksRes.data ?? [],
    learning_logs: learningRes.data ?? [],
    habits: habitsRes.data ?? [],
    habit_logs: habitLogsRes.data ?? [],
    time_entries: timeRes.data ?? [],
  };

  // Create pending report snapshot
  const { data: pendingReport, error: pendingErr } = await admin
    .from('ai_reports')
    .insert({
      user_id: user.id,
      report_type: reportType,
      status: 'pending',
      period_start: periodStart,
      period_end: periodEnd,
      model_id: DEFAULT_MODEL,
      schema_version: '1.0',
      input_snapshot: inputSnapshot,
      evidence_refs: [],
    })
    .select('*')
    .single();

  if (pendingErr || !pendingReport) {
    return jsonResponse(
      { error: `Failed to create report snapshot: ${pendingErr?.message ?? 'unknown error'}` },
      500
    );
  }

  const startedAt = Date.now();
  const systemPrompt = [
    'You are MEHANA OS AI Personal Coach.',
    'Analyze ONLY the provided real user data JSON. Never fabricate metrics, tasks, goals, or progress.',
    'Return strict JSON matching this exact shape:',
    '{',
    '  "headline": string,',
    '  "summary": string,',
    '  "key_insights": string[],',
    '  "recommendations": [{ "title": string, "action": string, "priority": "high" | "medium" | "low" }],',
    '  "risks_and_blockers": string[],',
    '  "evidence_refs": [{ "entity": string, "label": string, "detail": string }]',
    '}',
  ].join('\n');

  try {
    const aiRes = await fetch(`${DEFAULT_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: DEFAULT_MODEL,
        messages: [
          { role: 'system', content: systemPrompt },
          {
            role: 'user',
            content: `Workflow: ${reportType}\nPeriod: ${periodStart} to ${periodEnd}\nData:\n${JSON.stringify(inputSnapshot)}`,
          },
        ],
        response_format: { type: 'json_object' },
      }),
    });

    const latencyMs = Date.now() - startedAt;
    if (!aiRes.ok) {
      const errText = await aiRes.text();
      await admin
        .from('ai_reports')
        .update({
          status: 'failed',
          error_code: `groq_${aiRes.status}`,
          error_message: errText.slice(0, 500),
          completed_at: new Date().toISOString(),
        })
        .eq('id', pendingReport.id);
      await admin.from('ai_usage_logs').insert({
        user_id: user.id,
        report_id: pendingReport.id,
        report_type: reportType,
        model_id: DEFAULT_MODEL,
        status: 'provider_error',
        input_tokens: 0,
        output_tokens: 0,
        estimated_cost_usd: 0,
        latency_ms: latencyMs,
      });
      let providerMessage = `AI provider returned HTTP ${aiRes.status}`;
      try {
        const errJson = JSON.parse(errText) as { error?: { message?: string }; message?: string };
        if (errJson?.error?.message) {
          providerMessage = `Groq API error (${aiRes.status}): ${errJson.error.message}`;
        } else if (errJson?.message) {
          providerMessage = `Groq API error (${aiRes.status}): ${errJson.message}`;
        }
      } catch {
        if (errText.trim()) {
          providerMessage = `Groq API error (${aiRes.status}): ${errText.trim().slice(0, 200)}`;
        }
      }
      return jsonResponse({ error: providerMessage }, 502);
    }

    const aiJson = await aiRes.json();
    const contentRaw = aiJson.choices?.[0]?.message?.content ?? '{}';
    const cleanedText = String(contentRaw)
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '');
    const parsed = JSON.parse(cleanedText);
    const inputTokens = Number(aiJson.usage?.prompt_tokens ?? aiJson.usage?.input_tokens ?? 0);
    const outputTokens = Number(aiJson.usage?.completion_tokens ?? aiJson.usage?.output_tokens ?? 0);
    const totalTokens = Number(aiJson.usage?.total_tokens ?? inputTokens + outputTokens);
    const costUsd = estimateCostUsd(inputTokens, outputTokens);
    const evidenceRefs = Array.isArray(parsed.evidence_refs) ? parsed.evidence_refs : [];

    const { data: finalReport, error: finalizeErr } = await admin
      .from('ai_reports')
      .update({
        status: 'completed',
        structured_output: parsed,
        evidence_refs: evidenceRefs,
        prompt_tokens: inputTokens,
        completion_tokens: outputTokens,
        total_tokens: totalTokens,
        estimated_cost_usd: costUsd,
        completed_at: new Date().toISOString(),
      })
      .eq('id', pendingReport.id)
      .select('*')
      .single();

    if (finalizeErr || !finalReport) {
      return jsonResponse(
        { error: `Failed to finalize report: ${finalizeErr?.message ?? 'unknown error'}` },
        500
      );
    }

    await admin.from('ai_usage_logs').insert({
      user_id: user.id,
      report_id: finalReport.id,
      report_type: reportType,
      model_id: DEFAULT_MODEL,
      status: 'ok',
      input_tokens: inputTokens,
      output_tokens: outputTokens,
      estimated_cost_usd: costUsd,
      latency_ms: latencyMs,
    });

    return jsonResponse({ report: finalReport }, 200);
  } catch (err) {
    const latencyMs = Date.now() - startedAt;
    const message = err instanceof Error ? err.message : 'Unexpected provider error';
    await admin
      .from('ai_reports')
      .update({
        status: 'failed',
        error_code: 'runtime_error',
        error_message: message.slice(0, 500),
        completed_at: new Date().toISOString(),
      })
      .eq('id', pendingReport.id);
    await admin.from('ai_usage_logs').insert({
      user_id: user.id,
      report_id: pendingReport.id,
      report_type: reportType,
      model_id: DEFAULT_MODEL,
      status: 'provider_error',
      input_tokens: 0,
      output_tokens: 0,
      estimated_cost_usd: 0,
      latency_ms: latencyMs,
    });
    return jsonResponse({ error: message }, 500);
  }
});
