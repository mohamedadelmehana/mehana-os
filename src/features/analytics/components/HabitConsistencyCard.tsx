import * as React from 'react';
import { ChevronLeft, ChevronRight, Flame, Repeat } from 'lucide-react';
import { Panel, PanelBody, PanelHeader, PanelTitle } from '@/components/ui/panel';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ProgressBar } from '@/components/ui/form-fields';
import { EmptyState } from '@/components/shared/EmptyState';
import {
  addDaysToDateString,
  formatShortDate,
  getDayOfWeekFromDateString,
} from '@/lib/dates';
import { formatHabitSchedule, isHabitScheduledOnDate } from '@/lib/habits';
import type { HabitAnalyticsSummary } from '@/lib/analytics';
import type { HabitLogRow } from '@/lib/services/habitsService';
import { cn } from '@/lib/utils';

interface HabitConsistencyCardProps {
  data: HabitAnalyticsSummary;
  habitLogs: HabitLogRow[];
  todayIso: string;
}

type HeatCellState =
  | 'unscheduled'
  | 'future'
  | 'missed'
  | 'level1'
  | 'level2'
  | 'level3'
  | 'level4';

interface HeatmapCell {
  date: string;
  scheduledCount: number;
  completedCount: number;
  state: HeatCellState;
}

const MONTH_LABELS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const CELL_COLORS: Record<HeatCellState, string> = {
  future: 'bg-background border-border/60',
  unscheduled: 'bg-neutral-100 border-border',
  missed: 'bg-destructive/15 border-destructive/30',
  level1: 'bg-primary/20 border-primary/30',
  level2: 'bg-primary/40 border-primary/45',
  level3: 'bg-primary/70 border-primary/70',
  level4: 'bg-primary border-primary-dark/60',
};

export function HabitConsistencyCard({
  data,
  habitLogs,
  todayIso,
}: HabitConsistencyCardProps) {
  const currentYear = Number(todayIso.slice(0, 4));

  const availableYears = React.useMemo(() => {
    const years = new Set<number>([currentYear]);
    for (const row of data.rows) {
      const startYr = Number(row.habit.start_date.slice(0, 4));
      if (Number.isFinite(startYr) && startYr <= currentYear) {
        years.add(startYr);
      }
    }
    for (const log of habitLogs) {
      const logYr = Number(log.log_date.slice(0, 4));
      if (Number.isFinite(logYr) && logYr <= currentYear) {
        years.add(logYr);
      }
    }
    return Array.from(years).sort((a, b) => a - b);
  }, [currentYear, data.rows, habitLogs]);

  const [selectedYear, setSelectedYear] = React.useState<number>(currentYear);
  const [hoveredCell, setHoveredCell] = React.useState<HeatmapCell | null>(null);

  React.useEffect(() => {
    if (!availableYears.includes(selectedYear)) {
      setSelectedYear(currentYear);
    }
  }, [availableYears, selectedYear, currentYear]);

  const yearIndex = availableYears.indexOf(selectedYear);
  const canPrevYear = yearIndex > 0;
  const canNextYear = yearIndex >= 0 && yearIndex < availableYears.length - 1;

  // Build completed map: date -> Set<habitId>
  const completedByDate = React.useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const log of habitLogs) {
      if (!log.completed) continue;
      let set = map.get(log.log_date);
      if (!set) {
        set = new Set<string>();
        map.set(log.log_date, set);
      }
      set.add(log.habit_id);
    }
    return map;
  }, [habitLogs]);

  // Build weeks matrix (columns = weeks, rows = Sun..Sat) for selectedYear
  const { weeks, monthTicks, yearStats } = React.useMemo(() => {
    const activeHabits = data.rows.map((r) => r.habit);
    const start = `${selectedYear}-01-01`;
    const end = `${selectedYear}-12-31`;
    const leadingPad = getDayOfWeekFromDateString(start); // 0=Sun..6=Sat

    const allSlots: (HeatmapCell | null)[] = Array.from(
      { length: leadingPad },
      () => null
    );
    const ticks: { weekIndex: number; label: string }[] = [];
    let lastMonth = -1;
    let totalCompletedDays = 0;
    let totalMissedDays = 0;

    let cursor = start;
    while (cursor <= end) {
      const slotIdx = allSlots.length;
      const monthIdx = Number(cursor.slice(5, 7)) - 1;
      if (monthIdx !== lastMonth) {
        ticks.push({ weekIndex: Math.floor(slotIdx / 7), label: MONTH_LABELS[monthIdx] });
        lastMonth = monthIdx;
      }

      if (cursor > todayIso) {
        allSlots.push({
          date: cursor,
          scheduledCount: 0,
          completedCount: 0,
          state: 'future',
        });
      } else {
        const scheduledHabits = activeHabits.filter((h) =>
          isHabitScheduledOnDate(h, cursor)
        );
        const completedSet = completedByDate.get(cursor);
        const completedCount = scheduledHabits.filter((h) =>
          completedSet?.has(h.id)
        ).length;
        const scheduledCount = scheduledHabits.length;

        let state: HeatCellState = 'unscheduled';
        if (scheduledCount > 0) {
          if (completedCount === 0) {
            state = cursor === todayIso ? 'unscheduled' : 'missed';
            if (cursor !== todayIso) totalMissedDays += 1;
          } else {
            totalCompletedDays += 1;
            const ratio = completedCount / scheduledCount;
            if (ratio >= 1) state = 'level4';
            else if (ratio >= 0.75) state = 'level3';
            else if (ratio >= 0.4) state = 'level2';
            else state = 'level1';
          }
        }

        allSlots.push({
          date: cursor,
          scheduledCount,
          completedCount,
          state,
        });
      }

      cursor = addDaysToDateString(cursor, 1);
    }

    const weekCols: (HeatmapCell | null)[][] = [];
    for (let i = 0; i < allSlots.length; i += 7) {
      weekCols.push(allSlots.slice(i, i + 7));
    }

    return {
      weeks: weekCols,
      monthTicks: ticks,
      yearStats: { totalCompletedDays, totalMissedDays },
    };
  }, [selectedYear, todayIso, data.rows, completedByDate]);

  return (
    <Panel className="overflow-hidden">
      <PanelHeader className="flex flex-wrap items-start justify-between gap-2 space-y-0 pb-3">
        <div className="space-y-0.5">
          <PanelTitle className="text-base font-semibold">
            Habit Activity Heatmap &amp; Consistency
          </PanelTitle>
          <p className="text-xs text-muted-foreground">
            {yearStats.totalCompletedDays} active days · {yearStats.totalMissedDays} missed
            scheduled days in {selectedYear}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {data.bestCurrentStreak ? (
            <Badge tone="accent" className="gap-1 font-mono">
              <Flame className="h-3 w-3 text-warning" />
              Best: {data.bestCurrentStreak.count}
              {data.bestCurrentStreak.unit === 'weeks' ? 'w' : 'd'}
            </Badge>
          ) : null}
          {availableYears.length > 1 ? (
            <div className="inline-flex items-center gap-1 rounded-md border border-border bg-surface px-1 py-0.5">
              <Button
                size="icon"
                variant="ghost"
                className="h-6 w-6"
                disabled={!canPrevYear}
                onClick={() => canPrevYear && setSelectedYear(availableYears[yearIndex - 1])}
                aria-label="Previous year"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </Button>
              <span className="px-1.5 font-mono text-xs text-foreground tabular-nums">
                {selectedYear}
              </span>
              <Button
                size="icon"
                variant="ghost"
                className="h-6 w-6"
                disabled={!canNextYear}
                onClick={() => canNextYear && setSelectedYear(availableYears[yearIndex + 1])}
                aria-label="Next year"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          ) : (
            <Badge tone="outline" className="font-mono">
              {selectedYear}
            </Badge>
          )}
        </div>
      </PanelHeader>

      <PanelBody className="space-y-4">
        {data.activeCount === 0 ? (
          <EmptyState
            icon={Repeat}
            title="No active habits"
            description="Create daily, weekday, or weekly-count habits to populate the activity heatmap."
          />
        ) : (
          <>
            {/* GitHub-style Heatmap */}
            <div className="overflow-x-auto rounded-lg border border-border/70 bg-surface/60 p-3">
              <div className="inline-block min-w-max">
                {/* Month labels */}
                <div className="mb-1.5 flex gap-[3px] text-[10px] font-mono text-muted-foreground">
                  {weeks.map((_, wIdx) => {
                    const tick = monthTicks.find((t) => t.weekIndex === wIdx);
                    return (
                      <div key={wIdx} className="w-[11px] overflow-visible whitespace-nowrap">
                        {tick ? tick.label : ''}
                      </div>
                    );
                  })}
                </div>

                {/* Week columns */}
                <div
                  className="flex gap-[3px]"
                  role="img"
                  aria-label={`Habit activity heatmap for ${selectedYear}`}
                >
                  {weeks.map((week, wIdx) => (
                    <div key={wIdx} className="flex flex-col gap-[3px]">
                      {Array.from({ length: 7 }, (_, dIdx) => {
                        const cell = week[dIdx];
                        if (!cell) {
                          return <div key={dIdx} className="h-[11px] w-[11px]" />;
                        }
                        const label =
                          cell.state === 'future'
                            ? `${cell.date}: Upcoming`
                            : cell.state === 'unscheduled'
                              ? `${cell.date}: No habit scheduled`
                              : `${cell.date}: ${cell.completedCount}/${cell.scheduledCount} completed`;
                        return (
                          <button
                            key={cell.date}
                            type="button"
                            onMouseEnter={() => setHoveredCell(cell)}
                            onFocus={() => setHoveredCell(cell)}
                            onMouseLeave={() => setHoveredCell(null)}
                            title={label}
                            aria-label={label}
                            className={cn(
                              'h-[11px] w-[11px] rounded-[2px] border transition-transform hover:scale-125 focus:outline-none focus:ring-1 focus:ring-primary',
                              CELL_COLORS[cell.state]
                            )}
                          />
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>

              {/* Hover status + legend */}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
                <span className="font-mono">
                  {hoveredCell
                    ? hoveredCell.state === 'future'
                      ? `${formatShortDate(hoveredCell.date)} · Upcoming`
                      : hoveredCell.state === 'unscheduled'
                        ? `${formatShortDate(hoveredCell.date)} · Unscheduled`
                        : `${formatShortDate(hoveredCell.date)} · ${hoveredCell.completedCount}/${hoveredCell.scheduledCount} completed`
                    : 'Hover a square to inspect daily completion'}
                </span>
                <div className="flex items-center gap-1.5">
                  <span>Unscheduled</span>
                  <span className={cn('h-2.5 w-2.5 rounded-[2px] border', CELL_COLORS.unscheduled)} />
                  <span className="ms-1">Missed</span>
                  <span className={cn('h-2.5 w-2.5 rounded-[2px] border', CELL_COLORS.missed)} />
                  <span className="ms-1">Less</span>
                  <span className={cn('h-2.5 w-2.5 rounded-[2px] border', CELL_COLORS.level1)} />
                  <span className={cn('h-2.5 w-2.5 rounded-[2px] border', CELL_COLORS.level2)} />
                  <span className={cn('h-2.5 w-2.5 rounded-[2px] border', CELL_COLORS.level3)} />
                  <span className={cn('h-2.5 w-2.5 rounded-[2px] border', CELL_COLORS.level4)} />
                  <span>More</span>
                </div>
              </div>
            </div>

            {/* Aggregate bars + compact per-habit breakdown */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5 rounded-lg border border-border/80 bg-surface p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Avg. Weekly Consistency</span>
                  <span className="font-mono font-medium text-foreground tabular-nums">
                    {data.avgWeeklyConsistency === null
                      ? '—'
                      : `${data.avgWeeklyConsistency}%`}
                  </span>
                </div>
                <ProgressBar value={data.avgWeeklyConsistency} />
              </div>
              <div className="space-y-1.5 rounded-lg border border-border/80 bg-surface p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Avg. Monthly Consistency</span>
                  <span className="font-mono font-medium text-foreground tabular-nums">
                    {data.avgMonthlyConsistency === null
                      ? '—'
                      : `${data.avgMonthlyConsistency}%`}
                  </span>
                </div>
                <ProgressBar value={data.avgMonthlyConsistency} />
              </div>
            </div>

            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {data.rows.map(({ habit, stats }) => (
                <div
                  key={habit.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-border/70 bg-surface px-3 py-2 text-xs"
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: habit.color }}
                    />
                    <div className="min-w-0">
                      <div className="truncate font-medium text-foreground">
                        {habit.name}
                      </div>
                      <div className="truncate text-[10px] text-muted-foreground">
                        {formatHabitSchedule(habit)}
                      </div>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 font-mono text-[10px] tabular-nums">
                    <span className="text-muted-foreground">
                      {stats.monthlyConsistency.percent === null
                        ? '—'
                        : `${stats.monthlyConsistency.percent}%`}
                    </span>
                    <span className="inline-flex items-center gap-0.5 text-foreground">
                      <Flame className="h-3 w-3 text-warning" />
                      {stats.currentStreak}
                      {stats.streakUnit === 'weeks' ? 'w' : 'd'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </PanelBody>
    </Panel>
  );
}
