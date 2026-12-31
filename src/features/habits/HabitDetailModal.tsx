import * as React from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Flame,
  Trophy,
  CheckCircle2,
  CalendarDays,
} from 'lucide-react';
import { Modal, ModalContent } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ProgressBar } from '@/components/ui/form-fields';
import { GOAL_CATEGORY_LABELS } from '@/lib/constants';
import {
  addDaysToDateString,
  formatMonthYear,
  formatShortDate,
  getDayOfWeekFromDateString,
  getMonthDateStrings,
  getMonthStartDateString,
  parseDateStringUTC,
  formatDateStringUTC,
} from '@/lib/dates';
import {
  buildHabitHistoryCalendar,
  calculateHabitStats,
  formatHabitSchedule,
  getHabitIcon,
  type CalendarDayState,
} from '@/lib/habits';
import type { HabitLogRow, HabitRow } from '@/lib/services/habitsService';
import type { WeekStartDay } from '@/types/database';
import { cn } from '@/lib/utils';

interface HabitDetailModalProps {
  habit: HabitRow | null;
  logs: HabitLogRow[];
  todayIso: string;
  weekStartsOn: WeekStartDay;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onToggleDate?: (habit: HabitRow, dateIso: string, completed: boolean) => Promise<void>;
}

const WEEKDAY_HEADERS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const STATE_LABELS: Record<CalendarDayState, string> = {
  completed: 'Completed',
  missed: 'Missed',
  pending_today: 'Due today',
  unscheduled: 'Rest / unscheduled',
  before_start: 'Before start date',
  future: 'Upcoming',
};

export function HabitDetailModal({
  habit,
  logs,
  todayIso,
  weekStartsOn,
  open,
  onOpenChange,
  onToggleDate,
}: HabitDetailModalProps) {
  const [monthAnchor, setMonthAnchor] = React.useState<string>(() =>
    getMonthStartDateString(todayIso)
  );
  const [togglingDate, setTogglingDate] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
      setMonthAnchor(getMonthStartDateString(todayIso));
    }
  }, [open, todayIso, habit?.id]);

  if (!habit) return null;

  const Icon = getHabitIcon(habit.icon);
  const stats = calculateHabitStats(habit, logs, todayIso, weekStartsOn);
  const monthDays = getMonthDateStrings(monthAnchor);
  const leadingBlanks = getDayOfWeekFromDateString(monthDays[0]);
  const calendarDays = buildHabitHistoryCalendar(habit, logs, monthDays, todayIso);

  const shiftMonth = (delta: number) => {
    const d = parseDateStringUTC(monthAnchor);
    d.setUTCMonth(d.getUTCMonth() + delta, 1);
    setMonthAnchor(formatDateStringUTC(d));
  };

  const handleDayClick = async (dateIso: string, state: CalendarDayState) => {
    if (!onToggleDate || habit.archived_at) return;
    if (state === 'before_start' || state === 'future') return;
    if (dateIso > todayIso) return;
    setTogglingDate(dateIso);
    try {
      await onToggleDate(habit, dateIso, state === 'completed');
    } finally {
      setTogglingDate(null);
    }
  };

  return (
    <Modal open={open} onOpenChange={onOpenChange}>
      <ModalContent
        title={habit.name}
        description={`${GOAL_CATEGORY_LABELS[habit.category]} · ${formatHabitSchedule(habit)} · Started ${formatShortDate(habit.start_date)}`}
        className="max-w-xl"
      >
        <div className="space-y-5">
          {/* Header identity */}
          <div className="flex flex-wrap items-center gap-3">
            <div
              className="flex h-10 w-10 items-center justify-center rounded-lg border"
              style={{
                borderColor: `${habit.color}55`,
                backgroundColor: `${habit.color}18`,
                color: habit.color,
              }}
            >
              <Icon className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              {habit.description ? (
                <p className="text-xs text-muted-foreground">{habit.description}</p>
              ) : (
                <p className="text-xs text-muted-foreground">No description provided.</p>
              )}
              <div className="mt-1 flex flex-wrap gap-1.5">
                {habit.daily_target ? (
                  <Badge tone="accent">Target: {habit.daily_target}</Badge>
                ) : null}
                {habit.archived_at ? <Badge tone="neutral">Archived</Badge> : null}
              </div>
            </div>
          </div>

          {/* Core analytics tiles */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <div className="rounded-lg border border-border bg-surface p-3">
              <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <Flame className="h-3.5 w-3.5" />
                Current
              </div>
              <div className="mt-1 font-mono text-lg font-semibold text-foreground tabular-nums">
                {stats.currentStreak}
                <span className="ml-1 text-[10px] font-normal text-muted-foreground">
                  {stats.streakUnit === 'weeks' ? 'wk' : 'd'}
                </span>
              </div>
            </div>

            <div className="rounded-lg border border-border bg-surface p-3">
              <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <Trophy className="h-3.5 w-3.5" />
                Longest
              </div>
              <div className="mt-1 font-mono text-lg font-semibold text-foreground tabular-nums">
                {stats.longestStreak}
                <span className="ml-1 text-[10px] font-normal text-muted-foreground">
                  {stats.streakUnit === 'weeks' ? 'wk' : 'd'}
                </span>
              </div>
            </div>

            <div className="rounded-lg border border-border bg-surface p-3">
              <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Total
              </div>
              <div className="mt-1 font-mono text-lg font-semibold text-foreground tabular-nums">
                {stats.totalCompletions}
              </div>
            </div>

            <div className="rounded-lg border border-border bg-surface p-3">
              <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <CalendarDays className="h-3.5 w-3.5" />
                Overall
              </div>
              <div className="mt-1 font-mono text-lg font-semibold text-foreground tabular-nums">
                {stats.completionRate.percent === null
                  ? '—'
                  : `${stats.completionRate.percent}%`}
              </div>
            </div>
          </div>

          {/* Weekly & Monthly consistency */}
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5 rounded-lg border border-border bg-surface p-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">Weekly consistency</span>
                <span className="font-mono text-foreground tabular-nums">
                  {stats.weeklyConsistency.completed}/{stats.weeklyConsistency.scheduled}{' '}
                  ({stats.weeklyConsistency.percent === null ? '—' : `${stats.weeklyConsistency.percent}%`})
                </span>
              </div>
              <ProgressBar value={stats.weeklyConsistency.percent} />
            </div>
            <div className="space-y-1.5 rounded-lg border border-border bg-surface p-3">
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">Monthly consistency</span>
                <span className="font-mono text-foreground tabular-nums">
                  {stats.monthlyConsistency.completed}/{stats.monthlyConsistency.scheduled}{' '}
                  ({stats.monthlyConsistency.percent === null ? '—' : `${stats.monthlyConsistency.percent}%`})
                </span>
              </div>
              <ProgressBar value={stats.monthlyConsistency.percent} />
            </div>
          </div>

          {/* Historical Completion Calendar */}
          <div className="space-y-3 rounded-lg border border-border bg-surface p-3.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-foreground">
                Completion History · {formatMonthYear(monthAnchor)}
              </span>
              <div className="flex items-center gap-1">
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-7 w-7"
                  onClick={() => shiftMonth(-1)}
                  aria-label="Previous month"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 px-2 text-[11px]"
                  onClick={() => setMonthAnchor(getMonthStartDateString(todayIso))}
                >
                  Today
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  className="h-7 w-7"
                  onClick={() => shiftMonth(1)}
                  disabled={monthAnchor >= getMonthStartDateString(todayIso)}
                  aria-label="Next month"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center font-mono text-[10px] text-muted-foreground">
              {WEEKDAY_HEADERS.map((h) => (
                <div key={h} className="py-1">
                  {h}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1">
              {Array.from({ length: leadingBlanks }).map((_, i) => (
                <div key={`blank-${i}`} className="h-8" />
              ))}
              {calendarDays.map(({ date, state }) => {
                const dayNum = Number(date.slice(8, 10));
                const clickable =
                  Boolean(onToggleDate) &&
                  !habit.archived_at &&
                  state !== 'before_start' &&
                  state !== 'future' &&
                  date <= todayIso;
                const isToday = date === todayIso;
                return (
                  <button
                    key={date}
                    type="button"
                    disabled={!clickable || togglingDate === date}
                    onClick={() => void handleDayClick(date, state)}
                    title={`${date} — ${STATE_LABELS[state]}`}
                    className={cn(
                      'flex h-8 items-center justify-center rounded-md border font-mono text-[11px] tabular-nums transition-colors',
                      state === 'completed' && 'border-transparent text-white font-semibold',
                      state === 'missed' &&
                        'border-destructive/30 bg-destructive/10 text-destructive',
                      state === 'pending_today' &&
                        'border-primary/60 bg-primary/10 text-primary font-semibold',
                      state === 'unscheduled' &&
                        'border-border/60 bg-background/50 text-muted-foreground/60',
                      (state === 'before_start' || state === 'future') &&
                        'border-transparent text-muted-foreground/30',
                      isToday && 'ring-1 ring-primary/60',
                      clickable && 'hover:border-foreground/40 cursor-pointer',
                      !clickable && 'cursor-default'
                    )}
                    style={
                      state === 'completed'
                        ? { backgroundColor: habit.color }
                        : undefined
                    }
                  >
                    {dayNum}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-1 text-[10px] text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <span
                  className="h-2.5 w-2.5 rounded-sm"
                  style={{ backgroundColor: habit.color }}
                />
                Completed
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm border border-red-500/35 bg-red-500/15" />
                Missed
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm border border-primary/60 bg-primary/15" />
                Due today
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm border border-border bg-background/50" />
                Unscheduled
              </span>
            </div>
            {!habit.archived_at && onToggleDate ? (
              <p className="text-[10px] text-muted-foreground/80">
                Tip: Click any date up to {formatShortDate(todayIso)} (or{' '}
                {formatShortDate(addDaysToDateString(todayIso, -1))}) to toggle its completion.
              </p>
            ) : null}
          </div>
        </div>
      </ModalContent>
    </Modal>
  );
}
