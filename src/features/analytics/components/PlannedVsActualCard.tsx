import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Timer } from 'lucide-react';
import { Panel, PanelBody, PanelHeader, PanelTitle } from '@/components/ui/panel';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/shared/EmptyState';
import { formatMinutes } from '@/lib/metrics';
import type { PlannedVsActualSummary } from '@/lib/analytics';
import { CHART_COLORS, ChartTooltip } from './chartTheme';
import { cn } from '@/lib/utils';

interface PlannedVsActualCardProps {
  data: PlannedVsActualSummary;
  periodLabel: string;
}

function truncateLabel(text: string, max = 16): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

function formatDelta(mins: number): string {
  if (mins === 0) return '0m';
  const sign = mins > 0 ? '+' : '-';
  return `${sign}${formatMinutes(Math.abs(mins))}`;
}

export function PlannedVsActualCard({ data, periodLabel }: PlannedVsActualCardProps) {
  const varianceTone =
    data.variancePercent === null
      ? 'outline'
      : data.deltaMinutes > 0
        ? 'danger'
        : data.deltaMinutes < 0
          ? 'accent'
          : 'neutral';

  const chartData = data.items.slice(0, 8).map((item) => ({
    name: truncateLabel(item.title),
    fullTitle: item.title,
    estimated: item.estimatedMinutes,
    actual: item.actualMinutes,
    delta: item.deltaMinutes,
  }));

  return (
    <Panel className="overflow-hidden">
      <PanelHeader className="flex flex-wrap items-start justify-between gap-2 space-y-0 pb-3">
        <div className="space-y-0.5">
          <PanelTitle className="text-base font-semibold">
            Planned vs. Actual Variance
          </PanelTitle>
          <p className="text-xs text-muted-foreground">
            {periodLabel} · Source: <code className="text-[11px]">task_time_summary</code>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={varianceTone} className="font-mono">
            {data.variancePercent === null
              ? '—'
              : `${data.variancePercent > 0 ? '+' : ''}${data.variancePercent}% variance`}
          </Badge>
        </div>
      </PanelHeader>

      <PanelBody className="space-y-4">
        {data.comparableCount === 0 ? (
          <EmptyState
            icon={Timer}
            title="No estimated tasks in this period"
            description={
              data.unestimatedWithTimeCount > 0
                ? `${data.unestimatedWithTimeCount} task(s) have tracked time without an estimate. Missing estimates are excluded instead of treated as zero.`
                : 'Add estimated minutes to tasks and track time to measure planned vs. actual accuracy.'
            }
          />
        ) : (
          <>
            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-lg border border-border/80 bg-surface px-3 py-2">
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <span
                    className="h-2 w-2 rounded-sm"
                    style={{ backgroundColor: CHART_COLORS.planned }}
                  />
                  Planned
                </div>
                <div className="mt-0.5 font-mono text-base font-semibold text-foreground tabular-nums">
                  {formatMinutes(data.totalEstimatedMinutes)}
                </div>
              </div>
              <div className="rounded-lg border border-border/80 bg-surface px-3 py-2">
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <span
                    className="h-2 w-2 rounded-sm"
                    style={{ backgroundColor: CHART_COLORS.primary }}
                  />
                  Actual
                </div>
                <div className="mt-0.5 font-mono text-base font-semibold text-primary tabular-nums">
                  {formatMinutes(data.totalActualMinutes)}
                </div>
              </div>
              <div className="rounded-lg border border-border/80 bg-surface px-3 py-2">
                <div className="text-[11px] text-muted-foreground">Variance</div>
                <div
                  className={cn(
                    'mt-0.5 font-mono text-base font-semibold tabular-nums',
                    data.deltaMinutes > 0
                      ? 'text-destructive'
                      : data.deltaMinutes < 0
                        ? 'text-success'
                        : 'text-foreground'
                  )}
                >
                  {formatDelta(data.deltaMinutes)}
                </div>
              </div>
            </div>

            <div
              className="h-60 w-full rounded-lg border border-border/70 bg-surface/60 px-2 pt-3 pb-1"
              role="img"
              aria-label="Grouped bar chart comparing estimated and actual task durations"
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={chartData}
                  margin={{ top: 8, right: 12, left: -12, bottom: 8 }}
                  barGap={4}
                >
                  <CartesianGrid
                    stroke={CHART_COLORS.grid}
                    strokeDasharray="3 3"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: CHART_COLORS.axis, fontSize: 10 }}
                    axisLine={{ stroke: CHART_COLORS.grid }}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={(v) => formatMinutes(Number(v))}
                    tick={{ fill: CHART_COLORS.axis, fontSize: 10 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: 'rgba(23,23,23,0.04)' }}
                    content={
                      <ChartTooltip
                        valueFormatter={(val) =>
                          val === undefined ? '—' : formatMinutes(Number(val))
                        }
                      />
                    }
                  />
                  <Bar
                    dataKey="estimated"
                    name="Planned"
                    fill={CHART_COLORS.planned}
                    radius={[4, 4, 0, 0]}
                    maxBarSize={26}
                  />
                  <Bar
                    dataKey="actual"
                    name="Actual"
                    fill={CHART_COLORS.primary}
                    radius={[4, 4, 0, 0]}
                    maxBarSize={26}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>

            {data.unestimatedWithTimeCount > 0 ? (
              <p className="text-[11px] text-muted-foreground">
                Note: {data.unestimatedWithTimeCount} task(s) with tracked time have no
                estimate and are excluded rather than displayed as zero.
              </p>
            ) : null}
          </>
        )}
      </PanelBody>
    </Panel>
  );
}
