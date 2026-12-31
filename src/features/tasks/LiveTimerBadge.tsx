import { cn } from '@/lib/utils';
import { useElapsedTimer } from './useElapsedTimer';

interface LiveTimerBadgeProps {
  startedAt: string;
  compact?: boolean;
  className?: string;
}

export function LiveTimerBadge({
  startedAt,
  compact = false,
  className,
}: LiveTimerBadgeProps) {
  const { formatted } = useElapsedTimer(startedAt);

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border border-primary/35 bg-primary/15 px-2.5 py-0.5 text-primary',
        compact && 'px-2 py-0 text-[11px]',
        className
      )}
    >
      <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75" />
        <span className="relative inline-flex h-2 w-2 rounded-full bg-primary" />
      </span>
      {!compact ? (
        <span className="text-[10px] font-semibold uppercase tracking-wider">
          Running
        </span>
      ) : null}
      <span className="font-mono text-xs font-semibold tabular-nums">
        {formatted}
      </span>
    </span>
  );
}
