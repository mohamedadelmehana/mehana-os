import type { LucideIcon } from 'lucide-react';
import { Panel } from '@/components/ui/panel';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

type MetricTone = 'default' | 'accent' | 'success' | 'warning' | 'danger';

const iconToneClasses: Record<MetricTone, string> = {
  default: 'border-border bg-surface-elevated text-muted-foreground',
  accent: 'border-primary/30 bg-primary/10 text-primary',
  success: 'border-success/30 bg-success/10 text-success',
  warning: 'border-warning/30 bg-warning/10 text-warning',
  danger: 'border-destructive/30 bg-destructive/10 text-destructive',
};

interface MetricTileProps {
  label: string;
  value: string;
  hint?: string;
  icon: LucideIcon;
  loading?: boolean;
  tone?: MetricTone;
}

export function MetricTile({
  label,
  value,
  hint,
  icon: Icon,
  loading = false,
  tone = 'default',
}: MetricTileProps) {
  return (
    <Panel className="p-4 transition-colors hover:border-border/90">
      <div className="flex items-center justify-between gap-2.5">
        <span className="truncate text-xs font-medium text-muted-foreground">
          {label}
        </span>
        <div
          className={cn(
            'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border',
            iconToneClasses[tone]
          )}
        >
          <Icon className="h-3.5 w-3.5" />
        </div>
      </div>
      {loading ? (
        <Skeleton className="mt-3 h-7 w-20" />
      ) : (
        <div className="mt-2 font-mono text-2xl font-semibold tracking-tight text-foreground tabular-nums">
          {value}
        </div>
      )}
      {hint ? (
        <p className="mt-1 truncate text-[11px] text-muted-foreground">{hint}</p>
      ) : null}
    </Panel>
  );
}
