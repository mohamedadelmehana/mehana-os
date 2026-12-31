import * as React from 'react';
import { format, startOfWeek } from 'date-fns';
import { Loader2, Save } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, Textarea } from '@/components/ui/form-fields';
import { Panel, PanelBody, PanelDescription, PanelHeader, PanelTitle } from '@/components/ui/panel';
import { WEEK_START_INDEX } from '@/lib/constants';
import { todayDateString } from '@/lib/metrics';
import {
  getDailyReview,
  getWeeklyReview,
  upsertDailyReview,
  upsertWeeklyReview,
} from '@/lib/services/tasksService';
import { useAuth } from '@/features/auth/AuthContext';

export function DailyReviewPanel() {
  const [date, setDate] = React.useState(todayDateString());
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);

  const [prioritiesText, setPrioritiesText] = React.useState('');
  const [wins, setWins] = React.useState('');
  const [blockers, setBlockers] = React.useState('');
  const [lessons, setLessons] = React.useState('');
  const [tomorrow, setTomorrow] = React.useState('');
  const [energy, setEnergy] = React.useState('');
  const [focus, setFocus] = React.useState('');

  React.useEffect(() => {
    let active = true;
    setLoading(true);
    getDailyReview(date)
      .then((row) => {
        if (!active) return;
        const priorities = Array.isArray(row?.top_priorities)
          ? row.top_priorities.map(String).join('\n')
          : '';
        setPrioritiesText(priorities);
        setWins(row?.wins ?? '');
        setBlockers(row?.blockers ?? '');
        setLessons(row?.lessons_learned ?? '');
        setTomorrow(row?.tomorrow_focus ?? '');
        setEnergy(row?.energy_level ? String(row.energy_level) : '');
        setFocus(row?.focus_rating ? String(row.focus_rating) : '');
      })
      .catch((err) => {
        if (!active) return;
        toast.error('Could not load daily review', {
          description: err instanceof Error ? err.message : undefined,
        });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [date]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const topPriorities = prioritiesText
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean);
      await upsertDailyReview({
        review_date: date,
        top_priorities: topPriorities,
        wins: wins.trim() || null,
        blockers: blockers.trim() || null,
        lessons_learned: lessons.trim() || null,
        tomorrow_focus: tomorrow.trim() || null,
        energy_level: energy ? Number(energy) : null,
        focus_rating: focus ? Number(focus) : null,
      });
      toast.success(`Daily review saved for ${date}`);
    } catch (err) {
      toast.error('Failed to save daily review', {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Panel>
      <PanelHeader className="flex-row flex-wrap items-end justify-between gap-3 space-y-0">
        <div>
          <PanelTitle>Daily Review</PanelTitle>
          <PanelDescription>
            Stored uniquely per date in public.daily_reviews.
          </PanelDescription>
        </div>
        <div className="space-y-1">
          <Label htmlFor="daily-review-date">Review date</Label>
          <Input
            id="daily-review-date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-40"
          />
        </div>
      </PanelHeader>
      <PanelBody>
        {loading ? (
          <p className="py-6 text-xs text-muted-foreground">Loading review...</p>
        ) : (
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="dr-priorities">Top Priorities (one per line)</Label>
              <Textarea
                id="dr-priorities"
                value={prioritiesText}
                onChange={(e) => setPrioritiesText(e.target.value)}
                placeholder="1. Ship feature X&#10;2. Review lecture notes"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="dr-wins">Wins & Completed Work</Label>
                <Textarea
                  id="dr-wins"
                  value={wins}
                  onChange={(e) => setWins(e.target.value)}
                  placeholder="Concrete progress accomplished today..."
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="dr-blockers">Blockers / Distractions</Label>
                <Textarea
                  id="dr-blockers"
                  value={blockers}
                  onChange={(e) => setBlockers(e.target.value)}
                  placeholder="What slowed execution down?"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="dr-lessons">Lessons Learned</Label>
                <Textarea
                  id="dr-lessons"
                  value={lessons}
                  onChange={(e) => setLessons(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="dr-tomorrow">Tomorrow&apos;s Primary Focus</Label>
                <Textarea
                  id="dr-tomorrow"
                  value={tomorrow}
                  onChange={(e) => setTomorrow(e.target.value)}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="dr-energy">Energy Level (1–5)</Label>
                <Select
                  id="dr-energy"
                  value={energy}
                  onChange={(e) => setEnergy(e.target.value)}
                >
                  <option value="">Not rated</option>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {n} / 5
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="dr-focus">Focus Rating (1–5)</Label>
                <Select
                  id="dr-focus"
                  value={focus}
                  onChange={(e) => setFocus(e.target.value)}
                >
                  <option value="">Not rated</option>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {n} / 5
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="flex justify-end">
              <Button type="submit" size="sm" disabled={saving}>
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                Save daily review
              </Button>
            </div>
          </form>
        )}
      </PanelBody>
    </Panel>
  );
}

export function WeeklyReviewPanel() {
  const { settings } = useAuth();
  const weekStartsOn = WEEK_START_INDEX[settings?.week_starts_on ?? 'saturday'];

  const [weekStart, setWeekStart] = React.useState(() =>
    format(startOfWeek(new Date(), { weekStartsOn }), 'yyyy-MM-dd')
  );
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);

  const [keyWins, setKeyWins] = React.useState('');
  const [missed, setMissed] = React.useState('');
  const [rootCauses, setRootCauses] = React.useState('');
  const [nextPriorities, setNextPriorities] = React.useState('');
  const [satisfaction, setSatisfaction] = React.useState('');

  React.useEffect(() => {
    let active = true;
    setLoading(true);
    getWeeklyReview(weekStart)
      .then((row) => {
        if (!active) return;
        setKeyWins(row?.key_wins ?? '');
        setMissed(row?.missed_commitments ?? '');
        setRootCauses(row?.root_causes ?? '');
        setNextPriorities(
          Array.isArray(row?.next_week_priorities)
            ? row.next_week_priorities.map(String).join('\n')
            : ''
        );
        setSatisfaction(row?.satisfaction_score ? String(row.satisfaction_score) : '');
      })
      .catch((err) => {
        if (!active) return;
        toast.error('Could not load weekly review', {
          description: err instanceof Error ? err.message : undefined,
        });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [weekStart]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await upsertWeeklyReview({
        week_start_date: weekStart,
        key_wins: keyWins.trim() || null,
        missed_commitments: missed.trim() || null,
        root_causes: rootCauses.trim() || null,
        next_week_priorities: nextPriorities
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        satisfaction_score: satisfaction ? Number(satisfaction) : null,
      });
      toast.success(`Weekly review saved (week of ${weekStart})`);
    } catch (err) {
      toast.error('Failed to save weekly review', {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Panel>
      <PanelHeader className="flex-row flex-wrap items-end justify-between gap-3 space-y-0">
        <div>
          <PanelTitle>Weekly Review</PanelTitle>
          <PanelDescription>
            Independent retrospective stored uniquely per week start in public.weekly_reviews.
          </PanelDescription>
        </div>
        <div className="space-y-1">
          <Label htmlFor="weekly-review-date">Week start date</Label>
          <Input
            id="weekly-review-date"
            type="date"
            value={weekStart}
            onChange={(e) => setWeekStart(e.target.value)}
            className="w-40"
          />
        </div>
      </PanelHeader>
      <PanelBody>
        {loading ? (
          <p className="py-6 text-xs text-muted-foreground">Loading review...</p>
        ) : (
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="wr-wins">Key Wins</Label>
                <Textarea
                  id="wr-wins"
                  value={keyWins}
                  onChange={(e) => setKeyWins(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="wr-missed">Missed Commitments</Label>
                <Textarea
                  id="wr-missed"
                  value={missed}
                  onChange={(e) => setMissed(e.target.value)}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="wr-root">Root Causes</Label>
                <Textarea
                  id="wr-root"
                  value={rootCauses}
                  onChange={(e) => setRootCauses(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="wr-next">Next Week Priorities (one per line)</Label>
                <Textarea
                  id="wr-next"
                  value={nextPriorities}
                  onChange={(e) => setNextPriorities(e.target.value)}
                />
              </div>
            </div>

            <div className="max-w-xs space-y-1.5">
              <Label htmlFor="wr-score">Satisfaction Score (1–5)</Label>
              <Select
                id="wr-score"
                value={satisfaction}
                onChange={(e) => setSatisfaction(e.target.value)}
              >
                <option value="">Not rated</option>
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {n} / 5
                  </option>
                ))}
              </Select>
            </div>

            <div className="flex justify-end">
              <Button type="submit" size="sm" disabled={saving}>
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                Save weekly review
              </Button>
            </div>
          </form>
        )}
      </PanelBody>
    </Panel>
  );
}
