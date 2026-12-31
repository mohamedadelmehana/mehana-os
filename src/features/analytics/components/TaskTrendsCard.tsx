import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, CheckSquare } from 'lucide-react';
import { Panel, PanelBody, PanelHeader, PanelTitle } from '@/components/ui/panel';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/shared/EmptyState';
import type { TaskAnalyticsSummary } from '@/lib/analytics';
import { CHART_COLORS, ChartTooltip } from './chartTheme';

interface TaskTrendsCardProps {
  data: TaskAnalyticsSummary;
  periodLabel: string;
}

export function TaskTrendsCard({ data, periodLabel }: TaskTrendsCardProps) {
  return (
    <Panel className="overflow-hidden">
      <PanelHeader className="flex flex-wrap items-start justify-between gap-3 space-y-0 pb-3">
        <div className="space-y-0.5">
          <PanelTitle className="text-base font-semibold">
            Task Completion &amp; Overdue Trends
          </PanelTitle>
          <p className="text-xs text-muted-foreground">
            {periodLabel}
            {data.cancelledExcluded > 0
              ? ` · ${data.cancelledExcluded} cancelled excluded`
              : ' · Cancelled tasks excluded'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {data.overdue > 0 ? (
            <Badge tone="danger" className="gap-1 font-mono">
              <AlertTriangle className="h-3 w-3" />
              {data.overdue} overdue
            </Badge>
          ) : null}
          <Badge tone="accent" className="font-mono">
            {data.completionRate === null ? '—' : `${data.completionRate}% rate`}
          </Badge>
        </div>
      </PanelHeader>

      <PanelBody className="space-y-4">
        {data.total === 0 ? (
          <EmptyState
            icon={CheckSquare}
            title="No tasks in this period"
            description="Tasks scheduled or completed within this timeframe will appear here."
          />
        ) : (
          <>
            {/* Compact status summary row */}
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-lg border border-border/80 bg-surface px-3 py-2">
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: CHART_COLORS.positive }}
                  />
                  Completed
                </div>
                <div className="mt-0.5 font-mono text-lg font-semibold text-foreground tabular-nums">
                  {data.completed}
                </div>
              </div>
              <div className="rounded-lg border border-border/80 bg-surface px-3 py-2">
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: CHART_COLORS.primary }}
                  />
                  In Progress
                </div>
                <div className="mt-0.5 font-mono text-lg font-semibold text-foreground tabular-nums">
                  {data.inProgress}
                </div>
              </div>
              <div className="rounded-lg border border-border/80 bg-surface px-3 py-2">
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: CHART_COLORS.planned }}
                  />
                  Planned
                </div>
                <div className="mt-0.5 font-mono text-lg font-semibold text-foreground tabular-nums">
                  {data.planned}
                </div>
              </div>
              <div className="rounded-lg border border-border/80 bg-surface px-3 py-2">
                <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: CHART_COLORS.negative }}
                  />
                  Overdue
                </div>
                <div className="mt-0.5 font-mono text-lg font-semibold text-destructive tabular-nums">
                  {data.overdue}
                </div>
              </div>
            </div>

            {/* Recharts Area Chart */}
            <div
              className="h-64 w-full rounded-lg border border-border/70 bg-surface/60 px-2 pt-3 pb-1"
              role="img"
              aria-label="Area chart showing completed, in-progress, planned, and overdue task trends"
            >
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={data.buckets}
                  margin={{ top: 8, right: 12, left: -18, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="taskCompletedGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={CHART_COLORS.positive} stopOpacity={0.28} />
                      <stop offset="100%" stopColor={CHART_COLORS.positive} stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="taskInProgressGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={CHART_COLORS.primary} stopOpacity={0.24} />
                      <stop offset="100%" stopColor={CHART_COLORS.primary} stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="taskPlannedGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={CHART_COLORS.planned} stopOpacity={0.2} />
                      <stop offset="100%" stopColor={CHART_COLORS.planned} stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="taskOverdueGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={CHART_COLORS.negative} stopOpacity={0.22} />
                      <stop offset="100%" stopColor={CHART_COLORS.negative} stopOpacity={0} />
                    </linearGradient>
                  </defs>

                  <CartesianGrid
                    stroke={CHART_COLORS.grid}
                    strokeDasharray="3 3"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="label"
                    tick={{ fill: CHART_COLORS.axis, fontSize: 11 }}
                    axisLine={{ stroke: CHART_COLORS.grid }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fill: CHART_COLORS.axis, fontSize: 11 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ stroke: 'rgba(23,23,23,0.12)', strokeWidth: 1 }}
                    content={<ChartTooltip />}
                  />
                  <Area
                    type="monotone"
                    dataKey="completed"
                    name="Completed"
                    stroke={CHART_COLORS.positive}
                    strokeWidth={2}
                    fill="url(#taskCompletedGrad)"
                    activeDot={{ r: 4, strokeWidth: 0 }}
                  />
                  <Area
                    type="monotone"
                    dataKey="inProgress"
                    name="In Progress"
                    stroke={CHART_COLORS.primary}
                    strokeWidth={2}
                    fill="url(#taskInProgressGrad)"
                    activeDot={{ r: 4, strokeWidth: 0 }}
                  />
                  <Area
                    type="monotone"
                    dataKey="planned"
                    name="Planned"
                    stroke={CHART_COLORS.planned}
                    strokeWidth={1.75}
                    fill="url(#taskPlannedGrad)"
                    activeDot={{ r: 3.5, strokeWidth: 0 }}
                  />
                  <Area
                    type="monotone"
                    dataKey="overdue"
                    name="Overdue"
                    stroke={CHART_COLORS.negative}
                    strokeWidth={1.75}
                    strokeDasharray="4 3"
                    fill="url(#taskOverdueGrad)"
                    activeDot={{ r: 4, strokeWidth: 0 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </>
        )}
      </PanelBody>
    </Panel>
  );
}
