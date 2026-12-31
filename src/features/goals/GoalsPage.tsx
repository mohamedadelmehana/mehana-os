import * as React from 'react';
import {
  Plus,
  Search,
  Target,
  Pencil,
  Trash2,
  Eye,
  CalendarClock,
} from 'lucide-react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/shared/PageHeader';
import { EmptyState } from '@/components/shared/EmptyState';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, ProgressBar } from '@/components/ui/form-fields';
import { Badge } from '@/components/ui/badge';
import { Panel, PanelBody } from '@/components/ui/panel';
import { Skeleton } from '@/components/ui/skeleton';
import {
  GOAL_CATEGORIES,
  GOAL_CATEGORY_LABELS,
  GOAL_HORIZONS,
  GOAL_HORIZON_LABELS,
  GOAL_STATUSES,
  GOAL_STATUS_LABELS,
  PRIORITY_LABELS,
} from '@/lib/constants';
import { calculateGoalProgress } from '@/lib/metrics';
import {
  deleteGoal,
  listAllMilestones,
  listGoals,
  type GoalRow,
  type MilestoneRow,
} from '@/lib/services/goalsService';
import { listTasks, type TaskRow } from '@/lib/services/tasksService';
import {
  listActiveLearningLogs,
  type LearningLogRow,
} from '@/lib/services/learningService';
import { GoalFormModal } from './GoalFormModal';
import { GoalDetailModal } from './GoalDetailModal';

const EMPTY_MILESTONES: MilestoneRow[] = [];
const EMPTY_TASKS: TaskRow[] = [];
const EMPTY_LEARNING_LOGS: LearningLogRow[] = [];

export function GoalsPage() {
  const [goals, setGoals] = React.useState<GoalRow[]>([]);
  const [milestones, setMilestones] = React.useState<MilestoneRow[]>([]);
  const [tasks, setTasks] = React.useState<TaskRow[]>([]);
  const [learningLogs, setLearningLogs] = React.useState<LearningLogRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  const [search, setSearch] = React.useState('');
  const [categoryFilter, setCategoryFilter] = React.useState('all');
  const [horizonFilter, setHorizonFilter] = React.useState('all');
  const [statusFilter, setStatusFilter] = React.useState('all');

  const [formOpen, setFormOpen] = React.useState(false);
  const [editingGoal, setEditingGoal] = React.useState<GoalRow | null>(null);
  const [detailGoalId, setDetailGoalId] = React.useState<string | null>(null);

  const loadData = React.useCallback(async () => {
    setError(null);
    try {
      const [g, m, t, l] = await Promise.all([
        listGoals(),
        listAllMilestones(),
        listTasks(),
        listActiveLearningLogs(),
      ]);
      setGoals(g);
      setMilestones(m);
      setTasks(t);
      setLearningLogs(l);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to load goals';
      setError(msg);
      toast.error('Failed to load goals', { description: msg });
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  const milestonesByGoal = React.useMemo(() => {
    const map = new Map<string, MilestoneRow[]>();
    for (const m of milestones) {
      const arr = map.get(m.goal_id) ?? [];
      arr.push(m);
      map.set(m.goal_id, arr);
    }
    return map;
  }, [milestones]);

  const tasksByGoal = React.useMemo(() => {
    const map = new Map<string, TaskRow[]>();
    for (const t of tasks) {
      if (!t.goal_id) continue;
      const arr = map.get(t.goal_id) ?? [];
      arr.push(t);
      map.set(t.goal_id, arr);
    }
    return map;
  }, [tasks]);

  const learningByGoal = React.useMemo(() => {
    const map = new Map<string, LearningLogRow[]>();
    for (const entry of learningLogs) {
      if (!entry.goal_id) continue;
      const arr = map.get(entry.goal_id) ?? [];
      arr.push(entry);
      map.set(entry.goal_id, arr);
    }
    return map;
  }, [learningLogs]);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return goals.filter((g) => {
      if (categoryFilter !== 'all' && g.category !== categoryFilter) return false;
      if (horizonFilter !== 'all' && g.horizon !== horizonFilter) return false;
      if (statusFilter !== 'all' && g.status !== statusFilter) return false;
      if (
        q &&
        !g.title.toLowerCase().includes(q) &&
        !(g.description ?? '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [goals, search, categoryFilter, horizonFilter, statusFilter]);

  const handleDelete = async (goal: GoalRow) => {
    if (!window.confirm(`Delete goal "${goal.title}" and its milestones/history?`)) {
      return;
    }
    try {
      await deleteGoal(goal.id);
      toast.success('Goal deleted');
      await loadData();
    } catch (err) {
      toast.error('Delete failed', {
        description: err instanceof Error ? err.message : undefined,
      });
    }
  };

  const detailGoal = detailGoalId
    ? goals.find((g) => g.id === detailGoalId) ?? null
    : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Goals & Vision"
        description="Track yearly, quarterly, monthly, and weekly objectives with real targets and milestone history."
        badge={<Badge tone="outline">{goals.length} total</Badge>}
        actions={
          <Button
            size="sm"
            onClick={() => {
              setEditingGoal(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            New goal
          </Button>
        }
      />

      {/* Filters */}
      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search goals..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8"
          />
        </div>
        <Select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          aria-label="Filter by category"
        >
          <option value="all">All categories</option>
          {GOAL_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {GOAL_CATEGORY_LABELS[c]}
            </option>
          ))}
        </Select>
        <Select
          value={horizonFilter}
          onChange={(e) => setHorizonFilter(e.target.value)}
          aria-label="Filter by horizon"
        >
          <option value="all">All horizons</option>
          {GOAL_HORIZONS.map((h) => (
            <option key={h} value={h}>
              {GOAL_HORIZON_LABELS[h]}
            </option>
          ))}
        </Select>
        <Select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          aria-label="Filter by status"
        >
          <option value="all">All statuses</option>
          {GOAL_STATUSES.map((s) => (
            <option key={s} value={s}>
              {GOAL_STATUS_LABELS[s]}
            </option>
          ))}
        </Select>
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-xs text-destructive"
        >
          {error}
        </div>
      ) : null}

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-44 rounded-lg" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={Target}
          title={goals.length === 0 ? 'No goals defined yet' : 'No matching goals'}
          description={
            goals.length === 0
              ? 'Create your first 2027 yearly, quarterly, monthly, or weekly objective to start measuring real progress.'
              : 'Adjust your search or filter selections.'
          }
          action={
            goals.length === 0 ? (
              <Button
                size="sm"
                onClick={() => {
                  setEditingGoal(null);
                  setFormOpen(true);
                }}
              >
                <Plus className="h-4 w-4" />
                Create your first goal
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((goal) => {
            const gm = milestonesByGoal.get(goal.id) ?? [];
            const gt = tasksByGoal.get(goal.id) ?? [];
            const progress = calculateGoalProgress(goal, gm);
            return (
              <Panel
                key={goal.id}
                className="flex flex-col justify-between transition-colors hover:border-primary/40 hover:bg-surface-elevated/30"
              >
                <PanelBody className="space-y-3 p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge tone="accent">{GOAL_HORIZON_LABELS[goal.horizon]}</Badge>
                        <Badge tone="outline">{GOAL_STATUS_LABELS[goal.status]}</Badge>
                        <Badge tone="neutral">{PRIORITY_LABELS[goal.priority]}</Badge>
                      </div>
                      <h3 className="truncate text-sm font-semibold text-foreground">
                        {goal.title}
                      </h3>
                      <p className="text-[11px] text-muted-foreground">
                        {GOAL_CATEGORY_LABELS[goal.category]}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() => setDetailGoalId(goal.id)}
                        aria-label="View goal details"
                        title="Milestones & progress log"
                      >
                        <Eye className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() => {
                          setEditingGoal(goal);
                          setFormOpen(true);
                        }}
                        aria-label="Edit goal"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7"
                        onClick={() => void handleDelete(goal)}
                        aria-label="Delete goal"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-muted-foreground">{progress.label}</span>
                      <span className="font-mono font-medium text-foreground tabular-nums">
                        {progress.percent === null ? '—' : `${progress.percent}%`}
                      </span>
                    </div>
                    <ProgressBar value={progress.percent} />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-muted-foreground">
                    <span className="flex items-center gap-1 font-mono">
                      <CalendarClock className="h-3 w-3" />
                      Due {goal.deadline}
                    </span>
                    <span className="font-mono">
                      {gm.filter((m) => m.is_completed).length}/{gm.length} milestones ·{' '}
                      {gt.length} tasks · {(learningByGoal.get(goal.id) ?? []).length} logs
                    </span>
                  </div>
                </PanelBody>
              </Panel>
            );
          })}
        </div>
      )}

      <GoalFormModal
        open={formOpen}
        onOpenChange={setFormOpen}
        editingGoal={editingGoal}
        allGoals={goals}
        onSaved={loadData}
      />

      <GoalDetailModal
        goal={detailGoal}
        milestones={detailGoal ? milestonesByGoal.get(detailGoal.id) ?? EMPTY_MILESTONES : EMPTY_MILESTONES}
        linkedTasks={detailGoal ? tasksByGoal.get(detailGoal.id) ?? EMPTY_TASKS : EMPTY_TASKS}
        linkedLearning={detailGoal ? learningByGoal.get(detailGoal.id) ?? EMPTY_LEARNING_LOGS : EMPTY_LEARNING_LOGS}
        open={Boolean(detailGoal)}
        onOpenChange={(open) => {
          if (!open) setDetailGoalId(null);
        }}
        onChanged={loadData}
      />
    </div>
  );
}
