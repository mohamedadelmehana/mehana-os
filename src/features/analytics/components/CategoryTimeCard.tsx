import * as React from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { BookOpen, Clock, Info } from 'lucide-react';
import { Panel, PanelBody, PanelHeader, PanelTitle } from '@/components/ui/panel';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/shared/EmptyState';
import { formatMinutes } from '@/lib/metrics';
import type { TimeAnalyticsSummary } from '@/lib/analytics';
import { CATEGORY_DONUT_PALETTE, ChartTooltip } from './chartTheme';

interface CategoryTimeCardProps {
  data: TimeAnalyticsSummary;
  periodLabel: string;
}

export function CategoryTimeCard({ data, periodLabel }: CategoryTimeCardProps) {
  const donutData = React.useMemo(() => {
    const items = data.categories
      .filter((c) => c.learningMinutes > 0)
      .map((c, idx) => ({
        key: c.key,
        name: c.label,
        value: c.learningMinutes,
        sessions: c.learningSessions,
        percent:
          data.learningMinutes > 0
            ? Math.round((c.learningMinutes / data.learningMinutes) * 1000) / 10
            : 0,
        color: CATEGORY_DONUT_PALETTE[idx % CATEGORY_DONUT_PALETTE.length],
      }));
    return items;
  }, [data.categories, data.learningMinutes]);

  const hasLearning = data.learningMinutes > 0 && donutData.length > 0;
  const hasAny =
    hasLearning || data.executionMinutes > 0 || data.learningSessions > 0;

  return (
    <Panel className="overflow-hidden">
      <PanelHeader className="flex flex-wrap items-start justify-between gap-2 space-y-0 pb-3">
        <div className="space-y-0.5">
          <PanelTitle className="text-base font-semibold">
            Learning Distribution by Category
          </PanelTitle>
          <p className="text-xs text-muted-foreground">{periodLabel}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="outline" className="gap-1 font-mono">
            <BookOpen className="h-3 w-3 text-primary" />
            {formatMinutes(data.learningMinutes)} learn
          </Badge>
          <Badge tone="accent" className="gap-1 font-mono">
            <Clock className="h-3 w-3" />
            {formatMinutes(data.executionMinutes)} exec
          </Badge>
        </div>
      </PanelHeader>

      <PanelBody className="space-y-4">
        {!hasAny ? (
          <EmptyState
            icon={BookOpen}
            title="No learning or tracked time"
            description="Record Learning Journal sessions or run the task timer to visualize time distribution."
          />
        ) : (
          <>
            {data.linkedOverlapMinutes > 0 ? (
              <div className="flex items-start gap-2 rounded-md border border-primary/25 bg-primary/10 px-3 py-2 text-[11px] text-foreground/90">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                <span>
                  {formatMinutes(data.linkedOverlapMinutes)} of tracked time links to a
                  learning session and is deduplicated (
                  <strong className="font-mono">
                    {formatMinutes(data.uniqueTotalMinutes)}
                  </strong>{' '}
                  unique total).
                </span>
              </div>
            ) : null}

            {hasLearning ? (
              <div className="grid items-center gap-5 sm:grid-cols-[200px_1fr]">
                {/* Donut Chart */}
                <div
                  className="relative mx-auto h-48 w-48"
                  role="img"
                  aria-label="Donut chart showing learning time distribution by category"
                >
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={donutData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={56}
                        outerRadius={82}
                        paddingAngle={2}
                        stroke="hsl(var(--card))"
                        strokeWidth={2}
                      >
                        {donutData.map((entry) => (
                          <Cell key={entry.key} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        content={
                          <ChartTooltip
                            valueFormatter={(val) => {
                              const mins = Number(val) || 0;
                              const pct =
                                data.learningMinutes > 0
                                  ? Math.round((mins / data.learningMinutes) * 1000) / 10
                                  : 0;
                              return `${formatMinutes(mins)} (${pct}%)`;
                            }}
                          />
                        }
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="font-mono text-base font-semibold text-foreground tabular-nums">
                      {formatMinutes(data.learningMinutes)}
                    </span>
                    <span className="text-[10px] text-muted-foreground">
                      {data.learningSessions} session
                      {data.learningSessions === 1 ? '' : 's'}
                    </span>
                  </div>
                </div>

                {/* Category breakdown list */}
                <div className="space-y-2.5">
                  {donutData.map((item) => (
                    <div key={item.key} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="inline-flex min-w-0 items-center gap-2">
                          <span
                            className="h-2.5 w-2.5 shrink-0 rounded-sm"
                            style={{ backgroundColor: item.color }}
                          />
                          <span className="truncate font-medium text-foreground">
                            {item.name}
                          </span>
                        </span>
                        <span className="shrink-0 font-mono text-[11px] text-muted-foreground tabular-nums">
                          {formatMinutes(item.value)} · {item.percent}%
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${item.percent}%`,
                            backgroundColor: item.color,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-border bg-surface/50 px-4 py-5 text-center text-xs text-muted-foreground">
                No learning duration logged in this period. Tracked task time:{' '}
                <span className="font-mono font-medium text-foreground">
                  {formatMinutes(data.executionMinutes)}
                </span>{' '}
                across {data.timeEntriesCount} entr
                {data.timeEntriesCount === 1 ? 'y' : 'ies'}.
              </div>
            )}

            {/* Separate Tracked Execution Time footer summary (no double-counting) */}
            {data.executionMinutes > 0 && hasLearning ? (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/80 pt-3 text-xs text-muted-foreground">
                <span>
                  Tracked execution time (<code className="text-[10px]">time_entries</code>)
                </span>
                <span className="font-mono font-medium text-foreground tabular-nums">
                  {formatMinutes(data.executionMinutes)} ({data.timeEntriesCount} entries)
                </span>
              </div>
            ) : null}
          </>
        )}
      </PanelBody>
    </Panel>
  );
}
