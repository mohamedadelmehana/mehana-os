import * as React from 'react';
import {
  Archive,
  BookOpen,
  Calendar,
  Clock,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Target,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/PageHeader';
import { MetricTile } from '@/components/shared/MetricTile';
import { EmptyState } from '@/components/shared/EmptyState';
import { Panel, PanelBody, PanelHeader, PanelTitle } from '@/components/ui/panel';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/form-fields';
import { Modal, ModalContent } from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { GOAL_CATEGORIES, GOAL_CATEGORY_LABELS } from '@/lib/constants';
import {
  addDaysToDateString,
  formatLongDate,
  formatMonthYear,
  getMonthPrefix,
  getTodayInTimezone,
  getWeekStartDateString,
} from '@/lib/dates';
import { formatMinutes } from '@/lib/metrics';
import {
  archiveLearningEntry,
  listLearningEntries,
  restoreLearningEntry,
  type LearningEntryWithTags,
} from '@/lib/services/learningService';
import { listGoals, type GoalRow } from '@/lib/services/goalsService';
import { useAuth } from '@/features/auth/AuthContext';
import { LearningEntryFormModal } from './LearningEntryFormModal';
import { LearningEntryDetailModal } from './LearningEntryDetailModal';
import { cn } from '@/lib/utils';

export function LearningPage() {
  const { settings } = useAuth();
  const timezone = settings?.timezone ?? 'Africa/Cairo';
  const weekStartsOn = settings?.week_starts_on ?? 'saturday';
  const todayIso = React.useMemo(() => getTodayInTimezone(timezone), [timezone]);
  const weekStartIso = React.useMemo(
    () => getWeekStartDateString(todayIso, weekStartsOn),
    [todayIso, weekStartsOn]
  );
  const weekEndIso = React.useMemo(
    () => addDaysToDateString(weekStartIso, 6),
    [weekStartIso]
  );
  const currentMonthPrefix = getMonthPrefix(todayIso);

  const [entries, setEntries] = React.useState<LearningEntryWithTags[]>([]);
  const [goals, setGoals] = React.useState<GoalRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [showArchived, setShowArchived] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState('');
  const [categoryFilter, setCategoryFilter] = React.useState<string>('all');
  const [dateFilter, setDateFilter] = React.useState('');

  const [formOpen, setFormOpen] = React.useState(false);
  const [editingEntry, setEditingEntry] =
    React.useState<LearningEntryWithTags | null>(null);
  const [detailEntry, setDetailEntry] =
    React.useState<LearningEntryWithTags | null>(null);
  const [confirmArchiveEntry, setConfirmArchiveEntry] =
    React.useState<LearningEntryWithTags | null>(null);
  const [archiving, setArchiving] = React.useState(false);

  const loadData = React.useCallback(async () => {
    setError(null);
    try {
      const [e, g] = await Promise.all([listLearningEntries(), listGoals()]);
      setEntries(e);
      setGoals(g);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Unable to load learning journal';
      setError(msg);
      toast.error('Failed to load learning journal', { description: msg });
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  const activeEntries = React.useMemo(
    () => entries.filter((e) => !e.archived_at),
    [entries]
  );
  const archivedEntries = React.useMemo(
    () => entries.filter((e) => Boolean(e.archived_at)),
    [entries]
  );

  const goalById = React.useMemo(() => {
    const map = new Map<string, GoalRow>();
    for (const g of goals) map.set(g.id, g);
    return map;
  }, [goals]);

  // Daily, weekly, monthly & total summaries computed strictly from database records (active entries)
  const summary = React.useMemo(() => {
    const todayItems = activeEntries.filter((e) => e.entry_date === todayIso);
    const weekItems = activeEntries.filter(
      (e) => e.entry_date >= weekStartIso && e.entry_date <= weekEndIso
    );
    const monthItems = activeEntries.filter(
      (e) => getMonthPrefix(e.entry_date) === currentMonthPrefix
    );
    const todayMinutes = todayItems.reduce(
      (acc, e) => acc + (e.duration_minutes || 0),
      0
    );
    const weekMinutes = weekItems.reduce(
      (acc, e) => acc + (e.duration_minutes || 0),
      0
    );
    const monthMinutes = monthItems.reduce(
      (acc, e) => acc + (e.duration_minutes || 0),
      0
    );
    const totalMinutes = activeEntries.reduce(
      (acc, e) => acc + (e.duration_minutes || 0),
      0
    );
    const uniqueTags = new Set<string>();
    const bySubject = new Map<string, { label: string; count: number; minutes: number }>();
    for (const e of activeEntries) {
      for (const t of e.tags) uniqueTags.add(t.name.toLowerCase());
      const key = e.category ?? 'general';
      const label = e.category ? GOAL_CATEGORY_LABELS[e.category] : 'General';
      const prev = bySubject.get(key) ?? { label, count: 0, minutes: 0 };
      prev.count += 1;
      prev.minutes += e.duration_minutes || 0;
      bySubject.set(key, prev);
    }
    const subjectStats = Array.from(bySubject.entries())
      .map(([key, stat]) => ({ key, ...stat }))
      .sort((a, b) => b.minutes - a.minutes || b.count - a.count);

    return {
      todayCount: todayItems.length,
      todayMinutes,
      weekCount: weekItems.length,
      weekMinutes,
      monthCount: monthItems.length,
      monthMinutes,
      totalMinutes,
      totalActive: activeEntries.length,
      uniqueTagCount: uniqueTags.size,
      subjectStats,
    };
  }, [activeEntries, todayIso, weekStartIso, weekEndIso, currentMonthPrefix]);

  const filteredEntries = React.useMemo(() => {
    const base = showArchived ? archivedEntries : activeEntries;
    const q = searchQuery.trim().toLowerCase();

    return base.filter((entry) => {
      if (categoryFilter !== 'all') {
        if (categoryFilter === 'general') {
          if (entry.category !== null) return false;
        } else if (entry.category !== categoryFilter) {
          return false;
        }
      }
      if (dateFilter && entry.entry_date !== dateFilter) return false;
      if (q) {
        const haystack = [
          entry.title,
          entry.what_learned,
          entry.problems_solved ?? '',
          entry.reflection ?? '',
          ...entry.technologies,
          ...entry.skills_acquired,
          ...entry.tags.map((t) => t.name),
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [showArchived, archivedEntries, activeEntries, categoryFilter, dateFilter, searchQuery]);

  // Chronological grouping by entry_date (already sorted DESC from Supabase)
  const groupedByDate = React.useMemo(() => {
    const groups: { date: string; items: LearningEntryWithTags[] }[] = [];
    const map = new Map<string, LearningEntryWithTags[]>();
    for (const entry of filteredEntries) {
      const existing = map.get(entry.entry_date);
      if (existing) {
        existing.push(entry);
      } else {
        const arr = [entry];
        map.set(entry.entry_date, arr);
        groups.push({ date: entry.entry_date, items: arr });
      }
    }
    return groups;
  }, [filteredEntries]);

  const handleOpenCreate = () => {
    setEditingEntry(null);
    setFormOpen(true);
  };

  const handleOpenEdit = (entry: LearningEntryWithTags) => {
    setEditingEntry(entry);
    setFormOpen(true);
  };

  const handleArchiveConfirmed = async () => {
    if (!confirmArchiveEntry) return;
    setArchiving(true);
    try {
      await archiveLearningEntry(confirmArchiveEntry.id);
      toast.success('Entry archived');
      setConfirmArchiveEntry(null);
      await loadData();
    } catch (err) {
      toast.error('Could not archive entry', {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setArchiving(false);
    }
  };

  const handleRestore = async (entry: LearningEntryWithTags) => {
    try {
      await restoreLearningEntry(entry.id);
      toast.success('Entry restored');
      await loadData();
    } catch (err) {
      toast.error('Could not restore entry', {
        description: err instanceof Error ? err.message : undefined,
      });
    }
  };

  const hasFilters =
    searchQuery.trim().length > 0 || categoryFilter !== 'all' || dateFilter !== '';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Learning Journal"
        description={`Document insights, notes, and topics · ${formatMonthYear(currentMonthPrefix)}`}
        actions={
          <Button size="sm" onClick={handleOpenCreate}>
            <Plus className="h-4 w-4" />
            New entry
          </Button>
        }
      />

      {/* Daily, Weekly, Monthly & Total Summary Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricTile
          label="Today"
          value={String(summary.todayCount)}
          hint={
            summary.todayMinutes > 0
              ? `${formatMinutes(summary.todayMinutes)} logged today`
              : 'No duration logged today'
          }
          icon={Calendar}
          loading={loading}
        />
        <MetricTile
          label="This Week"
          value={formatMinutes(summary.weekMinutes)}
          hint={`${summary.weekCount} session${summary.weekCount === 1 ? '' : 's'} this week`}
          icon={Clock}
          loading={loading}
        />
        <MetricTile
          label="This Month"
          value={formatMinutes(summary.monthMinutes)}
          hint={`${summary.monthCount} session${summary.monthCount === 1 ? '' : 's'} in ${formatMonthYear(currentMonthPrefix)}`}
          icon={BookOpen}
          loading={loading}
        />
        <MetricTile
          label="Total Logged"
          value={formatMinutes(summary.totalMinutes)}
          hint={`${summary.totalActive} active · ${summary.uniqueTagCount} tags`}
          icon={Target}
          loading={loading}
        />
      </div>

      {/* Subject-Based Statistics */}
      {!loading && summary.subjectStats.length > 0 ? (
        <Panel>
              <PanelHeader className="pb-2.5">
                <PanelTitle className="text-sm font-semibold text-foreground">
                  By subject / category
                </PanelTitle>
              </PanelHeader>
          <PanelBody className="flex flex-wrap gap-2 pt-0">
            {summary.subjectStats.map((stat) => (
              <button
                key={stat.key}
                type="button"
                onClick={() =>
                  setCategoryFilter((prev) => (prev === stat.key ? 'all' : stat.key))
                }
                className={cn(
                  'inline-flex items-center gap-2 rounded-md border px-2.5 py-1.5 text-xs transition-colors',
                  categoryFilter === stat.key
                    ? 'border-primary bg-primary/15 text-foreground'
                    : 'border-border bg-surface text-muted-foreground hover:text-foreground'
                )}
              >
                <span className="font-medium text-foreground">{stat.label}</span>
                <span className="font-mono text-[11px] tabular-nums">
                  {stat.count} · {formatMinutes(stat.minutes)}
                </span>
              </button>
            ))}
          </PanelBody>
        </Panel>
      ) : null}

      {/* Search, Filter & View Controls */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2.5">
          <div className="relative min-w-[220px] flex-1 max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              aria-label="Search journal entries"
              placeholder="Search titles, notes, tags..."
              className="pl-9"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div className="w-full sm:w-48">
            <Select
              aria-label="Filter by category"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="all">All categories</option>
              <option value="general">General</option>
              {GOAL_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {GOAL_CATEGORY_LABELS[c]}
                </option>
              ))}
            </Select>
          </div>

          <Input
            type="date"
            aria-label="Filter by date"
            className="w-full sm:w-40"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
          />

          {hasFilters ? (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setSearchQuery('');
                setCategoryFilter('all');
                setDateFilter('');
              }}
            >
              <X className="h-3.5 w-3.5" />
              Clear
            </Button>
          ) : null}
        </div>

        <div className="inline-flex self-start rounded-lg border border-border bg-surface p-1">
          <button
            type="button"
            onClick={() => setShowArchived(false)}
            className={cn(
              'rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
              !showArchived
                ? 'bg-card text-foreground shadow-sm border border-border'
                : 'text-muted-foreground hover:text-foreground border border-transparent'
            )}
          >
            Active ({activeEntries.length})
          </button>
          <button
            type="button"
            onClick={() => setShowArchived(true)}
            className={cn(
              'rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
              showArchived
                ? 'bg-card text-foreground shadow-sm border border-border'
                : 'text-muted-foreground hover:text-foreground border border-transparent'
            )}
          >
            Archived ({archivedEntries.length})
          </button>
        </div>
      </div>

      {/* Error State */}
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

      {/* Timeline Content */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <Skeleton key={n} className="h-28 w-full rounded-xl" />
          ))}
        </div>
      ) : groupedByDate.length === 0 ? (
        <Panel>
          <PanelBody>
            <EmptyState
              icon={BookOpen}
              title={
                hasFilters
                  ? 'No matching entries'
                  : showArchived
                    ? 'No archived entries'
                    : 'Your learning journal is empty'
              }
              description={
                hasFilters
                  ? 'Try adjusting your search query, category, or date filter.'
                  : showArchived
                    ? 'Archived learning entries will appear here.'
                    : 'Record what you learned today so you can review and compound your knowledge over time.'
              }
              action={
                !showArchived && !hasFilters ? (
                  <Button size="sm" onClick={handleOpenCreate}>
                    <Plus className="h-4 w-4" />
                    Write first entry
                  </Button>
                ) : undefined
              }
            />
          </PanelBody>
        </Panel>
      ) : (
        <div className="space-y-6">
          {groupedByDate.map((group) => {
            const groupMinutes = group.items.reduce(
              (acc, item) => acc + (item.duration_minutes || 0),
              0
            );
            return (
              <section key={group.date} className="space-y-2.5">
                <div className="flex items-center justify-between border-b border-border pb-2">
                  <h3 className="text-sm font-semibold text-foreground">
                    {formatLongDate(group.date)}
                    {group.date === todayIso ? (
                      <span className="ms-2 text-xs font-medium text-primary">Today</span>
                    ) : null}
                  </h3>
                  {groupMinutes > 0 ? (
                    <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                      {formatMinutes(groupMinutes)}
                    </span>
                  ) : null}
                </div>

                <div className="grid gap-3">
                  {group.items.map((entry) => (
                    <Panel
                      key={entry.id}
                      className="transition-colors hover:border-primary/35 hover:bg-surface-elevated/30"
                    >
                      <PanelBody className="flex flex-col gap-3 p-5 sm:flex-row sm:items-start sm:justify-between">
                        <button
                          type="button"
                          onClick={() => setDetailEntry(entry)}
                          className="min-w-0 flex-1 space-y-2 text-left"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-foreground">
                              {entry.title}
                            </span>
                            {entry.category ? (
                              <Badge tone="accent">
                                {GOAL_CATEGORY_LABELS[entry.category]}
                              </Badge>
                            ) : (
                              <Badge tone="outline">General</Badge>
                            )}
                            {entry.duration_minutes > 0 ? (
                              <Badge tone="neutral" className="gap-1 font-mono">
                                <Clock className="h-3 w-3" />
                                {formatMinutes(entry.duration_minutes)}
                              </Badge>
                            ) : null}
                            {entry.goal_id && goalById.get(entry.goal_id) ? (
                              <Badge tone="outline" className="gap-1">
                                <Target className="h-3 w-3 text-primary" />
                                {goalById.get(entry.goal_id)?.title}
                              </Badge>
                            ) : null}
                          </div>

                          <p className="line-clamp-2 text-xs leading-relaxed text-muted-foreground">
                            {entry.what_learned}
                          </p>

                          {entry.tags.length > 0 ? (
                            <div className="flex flex-wrap gap-1.5">
                              {entry.tags.map((tag) => (
                                <span
                                  key={tag.id}
                                  className="rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground"
                                >
                                  #{tag.name}
                                </span>
                              ))}
                            </div>
                          ) : null}
                        </button>

                        <div className="flex shrink-0 items-center gap-1 self-end sm:self-start">
                          {!showArchived ? (
                            <>
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-8 w-8"
                                onClick={() => handleOpenEdit(entry)}
                                aria-label={`Edit ${entry.title}`}
                                title="Edit entry"
                              >
                                <Pencil className="h-4 w-4" />
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                className="h-8 w-8"
                                onClick={() => setConfirmArchiveEntry(entry)}
                                aria-label={`Archive ${entry.title}`}
                                title="Archive entry"
                              >
                                <Archive className="h-4 w-4" />
                              </Button>
                            </>
                          ) : (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => void handleRestore(entry)}
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              Restore
                            </Button>
                          )}
                        </div>
                      </PanelBody>
                    </Panel>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      <LearningEntryFormModal
        open={formOpen}
        onOpenChange={setFormOpen}
        editingEntry={editingEntry}
        goals={goals}
        todayIso={todayIso}
        onSaved={loadData}
      />

      {/* Detail Modal */}
      <LearningEntryDetailModal
        entry={detailEntry}
        linkedGoalTitle={
          detailEntry?.goal_id ? goalById.get(detailEntry.goal_id)?.title ?? null : null
        }
        open={Boolean(detailEntry)}
        onOpenChange={(open) => {
          if (!open) setDetailEntry(null);
        }}
        onEdit={handleOpenEdit}
        onRequestArchive={setConfirmArchiveEntry}
        onRestore={handleRestore}
      />

      {/* Archive Confirmation Modal */}
      <Modal
        open={Boolean(confirmArchiveEntry)}
        onOpenChange={(open) => {
          if (!open) setConfirmArchiveEntry(null);
        }}
      >
        <ModalContent
          title="Archive learning entry?"
          description="This hides the entry from your active timeline without deleting it. You can restore it anytime from Archived."
          className="max-w-md"
        >
          <div className="space-y-4">
            {confirmArchiveEntry ? (
              <div className="rounded-md border border-border bg-surface px-3 py-2 text-xs font-medium text-foreground">
                {confirmArchiveEntry.title}
              </div>
            ) : null}
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                onClick={() => setConfirmArchiveEntry(null)}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                disabled={archiving}
                onClick={() => void handleArchiveConfirmed()}
              >
                <Archive className="h-4 w-4" />
                Archive entry
              </Button>
            </div>
          </div>
        </ModalContent>
      </Modal>
    </div>
  );
}
