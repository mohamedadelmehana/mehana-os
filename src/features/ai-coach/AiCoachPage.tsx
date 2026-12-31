import * as React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Coins,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/PageHeader';
import { MetricTile } from '@/components/shared/MetricTile';
import { EmptyState } from '@/components/shared/EmptyState';
import { Panel, PanelBody, PanelHeader, PanelTitle } from '@/components/ui/panel';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/features/auth/AuthContext';
import {
  addDaysToDateString,
  getMonthStartDateString,
  getTodayInTimezone,
  getWeekStartDateString,
} from '@/lib/dates';
import {
  AI_WORKFLOWS,
  deleteAiReport,
  generateAiReport,
  listAiReports,
  listAiUsageLogs,
  type AiCoachStructuredOutput,
  type AiReportRow,
  type AiUsageLogRow,
} from '@/lib/services/aiCoachService';
import type { AiReportType } from '@/types/database';
import { cn } from '@/lib/utils';

function parseStructuredOutput(raw: unknown): AiCoachStructuredOutput | null {
  if (!raw || typeof raw !== 'object') return null;
  return raw as AiCoachStructuredOutput;
}

export function AiCoachPage() {
  const { settings } = useAuth();
  const timezone = settings?.timezone ?? 'Africa/Cairo';
  const weekStartsOn = settings?.week_starts_on ?? 'saturday';
  const aiEnabled = settings?.ai_enabled ?? true;
  const dailyLimit = settings?.ai_daily_request_limit ?? 20;
  const monthlyCap = Number(settings?.ai_monthly_cost_cap_usd ?? 10);
  const excludeNotes = settings?.exclude_notes_from_ai ?? false;

  const todayIso = React.useMemo(() => getTodayInTimezone(timezone), [timezone]);

  const [reports, setReports] = React.useState<AiReportRow[]>([]);
  const [usageLogs, setUsageLogs] = React.useState<AiUsageLogRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [selectedType, setSelectedType] = React.useState<AiReportType>('weekly_report');
  const [periodStart, setPeriodStart] = React.useState(() =>
    getWeekStartDateString(todayIso, weekStartsOn)
  );
  const [periodEnd, setPeriodEnd] = React.useState(todayIso);
  const [generating, setGenerating] = React.useState(false);
  const [activeReportId, setActiveReportId] = React.useState<string | null>(null);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);

  const loadData = React.useCallback(async () => {
    setError(null);
    try {
      const monthStart = `${todayIso.slice(0, 7)}-01T00:00:00.000Z`;
      const [r, u] = await Promise.all([listAiReports(), listAiUsageLogs(monthStart)]);
      setReports(r);
      setUsageLogs(u);
      setActiveReportId((prev) => prev ?? r[0]?.id ?? null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to load AI Coach history';
      setError(msg);
      toast.error('Failed to load AI Coach data', { description: msg });
    } finally {
      setLoading(false);
    }
  }, [todayIso]);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  // Sync smart default period when switching workflows
  const handleSelectWorkflow = (type: AiReportType) => {
    setSelectedType(type);
    const meta = AI_WORKFLOWS.find((w) => w.type === type);
    if (!meta) return;
    if (meta.defaultRange === 'day') {
      setPeriodStart(todayIso);
      setPeriodEnd(todayIso);
    } else if (meta.defaultRange === 'week') {
      const ws = getWeekStartDateString(todayIso, weekStartsOn);
      setPeriodStart(ws);
      setPeriodEnd(addDaysToDateString(ws, 6));
    } else {
      setPeriodStart(getMonthStartDateString(todayIso));
      setPeriodEnd(todayIso);
    }
  };

  const usageSummary = React.useMemo(() => {
    const todayPrefix = todayIso;
    const todayRequests = usageLogs.filter((u) => u.created_at.startsWith(todayPrefix)).length;
    const monthSpend = usageLogs.reduce(
      (acc, u) => acc + Number(u.estimated_cost_usd ?? 0),
      0
    );
    return { todayRequests, monthSpend };
  }, [usageLogs, todayIso]);

  const handleGenerate = async () => {
    if (!aiEnabled) {
      toast.error('AI Coach is disabled in your Settings.');
      return;
    }
    if (periodEnd < periodStart) {
      toast.error('End date must be on or after start date.');
      return;
    }
    setGenerating(true);
    try {
      const created = await generateAiReport({
        reportType: selectedType,
        periodStart,
        periodEnd,
      });
      toast.success('AI coaching report generated');
      await loadData();
      setActiveReportId(created.id);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to generate report';
      toast.error('AI Coach unavailable', { description: msg });
    } finally {
      setGenerating(false);
    }
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    try {
      await deleteAiReport(id);
      toast.success('Report deleted');
      setReports((prev) => prev.filter((r) => r.id !== id));
      setActiveReportId((prev) => (prev === id ? null : prev));
    } catch (err) {
      toast.error('Could not delete report', {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setDeletingId(null);
    }
  };

  const activeReport = reports.find((r) => r.id === activeReportId) ?? reports[0] ?? null;
  const output = activeReport ? parseStructuredOutput(activeReport.structured_output) : null;
  const selectedMeta = AI_WORKFLOWS.find((w) => w.type === selectedType);

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Personal Coach"
        description="Evidence-based coaching powered by Groq API via secure Supabase Edge Functions."
        badge={
          <Badge tone={aiEnabled ? 'success' : 'neutral'}>
            {aiEnabled ? 'Enabled' : 'Disabled'}
          </Badge>
        }
        actions={
          <Button
            size="sm"
            variant="outline"
            disabled={loading}
            onClick={() => void loadData()}
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </Button>
        }
      />

      {/* Guardrails & Metering KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricTile
          label="Daily Requests"
          value={`${usageSummary.todayRequests}/${dailyLimit}`}
          hint="Enforced server-side"
          icon={Sparkles}
          tone="accent"
          loading={loading}
        />
        <MetricTile
          label="Monthly Cost"
          value={`$${usageSummary.monthSpend.toFixed(4)}`}
          hint={`Cap: $${monthlyCap.toFixed(2)} / month`}
          icon={Coins}
          tone="default"
          loading={loading}
        />
        <MetricTile
          label="Saved Reports"
          value={String(reports.length)}
          hint="Immutable historical snapshots"
          icon={CheckCircle2}
          tone="success"
          loading={loading}
        />
        <MetricTile
          label="Privacy Mode"
          value={excludeNotes ? 'Strict' : 'Standard'}
          hint={excludeNotes ? 'Notes excluded from AI' : 'Notes included in AI'}
          icon={ShieldCheck}
          tone={excludeNotes ? 'success' : 'warning'}
          loading={loading}
        />
      </div>

      {error && !loading ? (
        <Panel className="border-destructive/30 bg-destructive/5">
          <PanelBody className="flex flex-wrap items-center justify-between gap-3 py-4 text-xs">
            <span className="text-destructive">{error}</span>
            <Button size="sm" variant="outline" onClick={() => void loadData()}>
              Retry
            </Button>
          </PanelBody>
        </Panel>
      ) : null}

      {/* Main Workspace: 9 Workflows | Viewer & History */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left: Workflow Launcher */}
        <Panel className="lg:col-span-5">
          <PanelHeader className="pb-3">
            <PanelTitle>Coaching Workflows (9)</PanelTitle>
            <p className="text-xs text-muted-foreground">
              Select a workflow and timeframe to run a server-side analysis.
            </p>
          </PanelHeader>
          <PanelBody className="space-y-4">
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-1">
              {AI_WORKFLOWS.map((wf) => {
                const active = wf.type === selectedType;
                return (
                  <button
                    key={wf.type}
                    type="button"
                    onClick={() => handleSelectWorkflow(wf.type)}
                    className={cn(
                      'rounded-lg border px-3.5 py-2.5 text-start transition-colors',
                      active
                        ? 'border-primary/40 bg-primary/[0.06] text-foreground'
                        : 'border-border bg-background/50 text-muted-foreground hover:border-border/80 hover:bg-surface-elevated/50 hover:text-foreground'
                    )}
                  >
                    <div className="text-xs font-semibold text-foreground">
                      {wf.label}
                    </div>
                    <div className="mt-0.5 text-[11px] text-muted-foreground">
                      {wf.description}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="grid gap-3 border-t border-border pt-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="ai-start">Period start</Label>
                <Input
                  id="ai-start"
                  type="date"
                  value={periodStart}
                  onChange={(e) => setPeriodStart(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ai-end">Period end</Label>
                <Input
                  id="ai-end"
                  type="date"
                  value={periodEnd}
                  onChange={(e) => setPeriodEnd(e.target.value)}
                />
              </div>
            </div>

            <Button
              className="w-full"
              disabled={generating || !aiEnabled}
              onClick={() => void handleGenerate()}
            >
              {generating ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4" />
              )}
              {generating
                ? 'Analyzing your data...'
                : `Run ${selectedMeta?.label ?? 'analysis'}`}
            </Button>

            <p className="text-[11px] leading-relaxed text-muted-foreground">
              Requires the <code className="font-mono text-[10px]">ai-coach</code>{' '}
              Supabase Edge Function with <code className="font-mono text-[10px]">GROQ_API_KEY</code>{' '}
              set as a server-side secret. Keys are never stored in the browser.
            </p>
          </PanelBody>
        </Panel>

        {/* Right: Report Viewer & History */}
        <div className="space-y-5 lg:col-span-7">
          <Panel>
            <PanelHeader className="flex flex-row items-start justify-between gap-3 space-y-0 pb-3">
              <div>
                <PanelTitle>
                  {activeReport
                    ? AI_WORKFLOWS.find((w) => w.type === activeReport.report_type)?.label ??
                      activeReport.report_type
                    : 'Report Viewer'}
                </PanelTitle>
                {activeReport ? (
                  <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">
                    {activeReport.period_start} → {activeReport.period_end} ·{' '}
                    {activeReport.model_id}
                  </p>
                ) : null}
              </div>
              {activeReport ? (
                <div className="flex items-center gap-2">
                  <Badge
                    tone={
                      activeReport.status === 'completed'
                        ? 'success'
                        : activeReport.status === 'failed'
                          ? 'danger'
                          : 'warning'
                    }
                  >
                    {activeReport.status}
                  </Badge>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8"
                    disabled={deletingId === activeReport.id}
                    onClick={() => void handleDelete(activeReport.id)}
                    aria-label="Delete report"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ) : null}
            </PanelHeader>
            <PanelBody>
              {loading ? (
                <Skeleton className="h-48 w-full rounded-lg" />
              ) : !activeReport ? (
                <EmptyState
                  icon={Sparkles}
                  title="No AI reports yet"
                  description="Choose a workflow on the left and run an analysis once the ai-coach Edge Function is deployed."
                />
              ) : activeReport.status === 'failed' ? (
                <div className="flex items-start gap-2.5 rounded-lg border border-destructive/30 bg-destructive/10 p-4 text-xs text-destructive">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <div className="font-semibold">Report failed</div>
                    <p className="mt-0.5">
                      {activeReport.error_message || 'Provider error occurred.'}
                    </p>
                  </div>
                </div>
              ) : output ? (
                <div className="space-y-4 text-xs">
                  {output.headline ? (
                    <h3 className="text-base font-semibold text-foreground">
                      {output.headline}
                    </h3>
                  ) : null}
                  {output.summary ? (
                    <p className="leading-relaxed text-muted-foreground">
                      {output.summary}
                    </p>
                  ) : null}

                  {output.key_insights && output.key_insights.length > 0 ? (
                    <div className="space-y-1.5">
                      <h4 className="font-semibold text-foreground">Key insights</h4>
                      <ul className="list-disc space-y-1 ps-5 text-muted-foreground">
                        {output.key_insights.map((item, i) => (
                          <li key={i}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  ) : null}

                  {output.recommendations && output.recommendations.length > 0 ? (
                    <div className="space-y-2">
                      <h4 className="font-semibold text-foreground">Recommendations</h4>
                      <div className="space-y-2">
                        {output.recommendations.map((rec, i) => (
                          <div
                            key={i}
                            className="rounded-lg border border-border bg-background/60 p-3"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-medium text-foreground">
                                {rec.title}
                              </span>
                              {rec.priority ? (
                                <Badge
                                  tone={
                                    rec.priority === 'high'
                                      ? 'accent'
                                      : rec.priority === 'medium'
                                        ? 'warning'
                                        : 'neutral'
                                  }
                                >
                                  {rec.priority}
                                </Badge>
                              ) : null}
                            </div>
                            <p className="mt-1 text-muted-foreground">{rec.action}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  <div className="flex flex-wrap gap-3 border-t border-border pt-3 font-mono text-[10px] text-muted-foreground">
                    <span>Tokens: {activeReport.total_tokens ?? 0}</span>
                    <span>
                      Est. cost: ${Number(activeReport.estimated_cost_usd ?? 0).toFixed(5)}
                    </span>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Report is still processing.
                </p>
              )}
            </PanelBody>
          </Panel>

          {/* Historical Reports List */}
          <Panel>
            <PanelHeader className="pb-3">
              <PanelTitle>Report History ({reports.length})</PanelTitle>
            </PanelHeader>
            <PanelBody>
              {reports.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Generated reports will be archived here automatically.
                </p>
              ) : (
                <div className="divide-y divide-border/80">
                  {reports.slice(0, 10).map((report) => {
                    const isActive = report.id === activeReport?.id;
                    const label =
                      AI_WORKFLOWS.find((w) => w.type === report.report_type)?.label ??
                      report.report_type;
                    return (
                      <button
                        key={report.id}
                        type="button"
                        onClick={() => setActiveReportId(report.id)}
                        className={cn(
                          '-mx-2 flex w-[calc(100%+1rem)] items-center justify-between gap-3 rounded-lg px-2 py-2.5 text-start text-xs transition-colors',
                          isActive
                            ? 'bg-primary/[0.08] text-foreground'
                            : 'hover:bg-surface-elevated/70'
                        )}
                      >
                        <div className="min-w-0">
                          <div className="truncate font-medium text-foreground">
                            {label}
                          </div>
                          <div className="font-mono text-[10px] text-muted-foreground">
                            {report.period_start} → {report.period_end}
                          </div>
                        </div>
                        <Badge
                          tone={
                            report.status === 'completed'
                              ? 'success'
                              : report.status === 'failed'
                                ? 'danger'
                                : 'warning'
                          }
                        >
                          {report.status}
                        </Badge>
                      </button>
                    );
                  })}
                </div>
              )}
            </PanelBody>
          </Panel>
        </div>
      </div>
    </div>
  );
}

export default AiCoachPage;
