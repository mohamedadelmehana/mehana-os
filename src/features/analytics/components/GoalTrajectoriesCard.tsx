import * as React from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CalendarClock, Target } from 'lucide-react';
import { Panel, PanelBody, PanelHeader, PanelTitle } from '@/components/ui/panel';
import { Badge } from '@/components/ui/badge';
import { ProgressBar, Select } from '@/components/ui/form-fields';
import { EmptyState } from '@/components/shared/EmptyState';
import { GOAL_CATEGORY_LABELS, GOAL_HORIZON_LABELS } from '@/lib/constants';
import type { GoalAnalyticsSummary } from '@/lib/analytics';
import { CATEGORY_DONUT_PALETTE, CHART_COLORS, ChartTooltip } from './chartTheme';
import { cn } from '@/lib/utils';

interface GoalTrajectoriesCardProps {
  data: GoalAnalyticsSummary;
}

export function GoalTrajectoriesCard({ data }: GoalTrajectoriesCardProps) {
  const [selectedGoalId, setSelectedGoalId] = React.useState<string>('');
  const [compareMode, setCompareMode] = React.useState(false);

  React.useEffect(() => {
    if (data.trajectories.length === 0) {
      setSelectedGoalId('');
      return;
    }
    const exists = data.trajectories.some((t) => t.goalId === selectedGoalId);
    if (!exists) {
      setSelectedGoalId(data.trajectories[0].goalId);
    }
  }, [data.trajectories, selectedGoalId]);

  const comparableGoals = React.useMemo(
    () =>
      data.trajectories.filter(
        (g) => g.points.length > 0 && g.points.every((p) => p.percent !== null)
      ),
    [data.trajectories]
  );
  const canCompare = comparableGoals.length >= 2;

  React.useEffect(() => {
    if (!canCompare && compareMode) {
      setCompareMode(false);
    }
  }, [canCompare, compareMode]);

  const selected = data.trajectories.find((t) => t.goalId === selectedGoalId) ?? null;

  // Build single-goal chart dataset directly from actual goal_progress_logs (no interpolation!)
  const singleChart = React.useMemo(() => {
    if (!selected || selected.points.length === 0) return null;
    const usePercent = selected.points.every((p) => p.percent !== null);
    const rows = selected.points.map((pt) => ({
      date: pt.date,
      value: usePercent ? pt.percent! : pt.recordedValue,
      recordedValue: pt.recordedValue,
      percent: pt.percent,
      note: pt.note,
    }));
    return { rows, usePercent };
  }, [selected]);

  // Build multi-goal dataset using only actual recorded dates (connectNulls leaves gaps un-fabricated)
  const compareChart = React.useMemo(() => {
    if (!compareMode || !canCompare) return null;
    const topGoals = comparableGoals.slice(0, 4);
    const dateSet = new Set<string>();
    for (const g of topGoals) {
      for (const p of g.points) dateSet.add(p.date);
    }
    const dates = Array.from(dateSet).sort();
    const rows = dates.map((date) => {
      const row: Record<string, string | number | null> = { date };
      for (const g of topGoals) {
        // Use the latest actual log on that exact date, else null (never fabricate!)
        const matching = g.points.filter((p) => p.date === date);
        row[g.goalId] = matching.length > 0 ? matching[matching.length - 1].percent : null;
      }
      return row;
    });
    return { goals: topGoals, rows };
  }, [compareMode, canCompare, comparableGoals]);

  return (
    <Panel className="overflow-hidden">
      <PanelHeader className="flex flex-wrap items-start justify-between gap-2 space-y-0 pb-3">
        <div className="space-y-0.5">
          <PanelTitle className="text-base font-semibold">
            Goal Progress Trajectories
          </PanelTitle>
          <p className="text-xs text-muted-foreground">
            Actual recorded entries from <code className="text-[11px]">goal_progress_logs</code>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canCompare ? (
            <div className="inline-flex rounded-md border border-border bg-surface p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setCompareMode(false)}
                className={cn(
                  'rounded px-2 py-1 font-medium transition-colors',
                  !compareMode
                    ? 'bg-card text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                Single
              </button>
              <button
                type="button"
                onClick={() => setCompareMode(true)}
                className={cn(
                  'rounded px-2 py-1 font-medium transition-colors',
                  compareMode
                    ? 'bg-card text-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                Compare
              </button>
            </div>
          ) : null}
          <Badge tone="outline" className="gap-1 font-mono">
            <CalendarClock className="h-3 w-3" />
            {data.focusYear} elapsed: {data.calendarElapsedPercent.toFixed(1)}%
          </Badge>
        </div>
      </PanelHeader>

      <PanelBody className="space-y-4">
        {/* Actual Progress vs Calendar Elapsed (kept strictly separate) */}
        <div className="grid gap-3 rounded-lg border border-border/80 bg-surface p-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">Actual Goal Progress Avg.</span>
              <span className="font-mono font-medium text-foreground tabular-nums">
                {data.averageProgressPercent === null
                  ? '—'
                  : `${data.averageProgressPercent}%`}
              </span>
            </div>
            <ProgressBar value={data.averageProgressPercent} />
          </div>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">
                {data.focusYear} Calendar Elapsed
              </span>
              <span className="font-mono text-muted-foreground tabular-nums">
                {data.calendarElapsedPercent.toFixed(1)}%
              </span>
            </div>
            <ProgressBar value={data.calendarElapsedPercent} />
          </div>
        </div>

        {data.trajectories.length === 0 ? (
          <EmptyState
            icon={Target}
            title="No active goals found"
            description="Create measurable goals and log progress entries to view historical trajectories."
          />
        ) : compareMode && compareChart ? (
          <div className="space-y-2.5">
            <div
              className="h-60 w-full rounded-lg border border-border/70 bg-surface/60 px-2 pt-3 pb-1"
              role="img"
              aria-label="Multi-goal progress trajectory comparison chart"
            >
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={compareChart.rows}
                  margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
                >
                  <CartesianGrid
                    stroke={CHART_COLORS.grid}
                    strokeDasharray="3 3"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="date"
                    tick={{ fill: CHART_COLORS.axis, fontSize: 10 }}
                    axisLine={{ stroke: CHART_COLORS.grid }}
                    tickLine={false}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tickFormatter={(v) => `${v}%`}
                    tick={{ fill: CHART_COLORS.axis, fontSize: 10 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    content={
                      <ChartTooltip
                        valueFormatter={(val) =>
                          val === undefined || val === null ? '—' : `${val}%`
                        }
                      />
                    }
                  />
                  {compareChart.goals.map((g, idx) => (
                    <Line
                      key={g.goalId}
                      type="monotone"
                      dataKey={g.goalId}
                      name={g.title}
                      stroke={CATEGORY_DONUT_PALETTE[idx % CATEGORY_DONUT_PALETTE.length]}
                      strokeWidth={2}
                      connectNulls={false}
                      dot={{ r: 3.5, strokeWidth: 0 }}
                      activeDot={{ r: 5 }}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div className="flex flex-wrap gap-3 text-[11px] text-muted-foreground">
              {compareChart.goals.map((g, idx) => (
                <span key={g.goalId} className="inline-flex items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{
                      backgroundColor:
                        CATEGORY_DONUT_PALETTE[idx % CATEGORY_DONUT_PALETTE.length],
                    }}
                  />
                  <span className="max-w-[160px] truncate">{g.title}</span>
                </span>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="w-full sm:w-64">
                <Select
                  aria-label="Select goal trajectory"
                  value={selectedGoalId}
                  onChange={(e) => setSelectedGoalId(e.target.value)}
                >
                  {data.trajectories.map((g) => (
                    <option key={g.goalId} value={g.goalId}>
                      {g.title} ({g.points.length} logs)
                    </option>
                  ))}
                </Select>
              </div>
              {selected ? (
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <Badge tone="outline">{GOAL_HORIZON_LABELS[selected.horizon]}</Badge>
                  <Badge tone="neutral">{GOAL_CATEGORY_LABELS[selected.category]}</Badge>
                  <span className="font-mono text-muted-foreground tabular-nums">
                    {selected.progressLabel}
                  </span>
                </div>
              ) : null}
            </div>

            {selected && singleChart ? (
              <div
                className="h-56 w-full rounded-lg border border-border/70 bg-surface/60 px-2 pt-3 pb-1"
                role="img"
                aria-label={`Progress trajectory for ${selected.title}`}
              >
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={singleChart.rows}
                    margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
                  >
                    <CartesianGrid
                      stroke={CHART_COLORS.grid}
                      strokeDasharray="3 3"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="date"
                      tick={{ fill: CHART_COLORS.axis, fontSize: 10 }}
                      axisLine={{ stroke: CHART_COLORS.grid }}
                      tickLine={false}
                    />
                    <YAxis
                      domain={singleChart.usePercent ? [0, 100] : ['auto', 'auto']}
                      tickFormatter={(v) => (singleChart.usePercent ? `${v}%` : String(v))}
                      tick={{ fill: CHART_COLORS.axis, fontSize: 10 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      content={
                        <ChartTooltip
                          valueFormatter={(val) => {
                            if (val === undefined) return '—';
                            return singleChart.usePercent
                              ? `${val}%`
                              : `${val}${selected.targetUnit ? ` ${selected.targetUnit}` : ''}`;
                          }}
                        />
                      }
                    />
                    <Line
                      type="monotone"
                      dataKey="value"
                      name={singleChart.usePercent ? 'Progress' : 'Recorded value'}
                      stroke={CHART_COLORS.primary}
                      strokeWidth={2.5}
                      dot={{ r: 4, fill: '#FFFFFF', stroke: CHART_COLORS.primary, strokeWidth: 2 }}
                      activeDot={{ r: 5.5 }}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-border bg-surface/50 px-4 py-7 text-center text-xs text-muted-foreground">
                No progress entries logged yet for{' '}
                <span className="font-medium text-foreground">{selected?.title}</span>.
                Record progress in Goals &amp; Vision to plot its historical trajectory.
              </div>
            )}
          </div>
        )}
      </PanelBody>
    </Panel>
  );
}
