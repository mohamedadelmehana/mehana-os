import * as React from 'react';
import { cn } from '@/lib/utils';

type BadgeTone = 'neutral' | 'accent' | 'outline' | 'danger' | 'success' | 'warning';

const toneMap: Record<BadgeTone, string> = {
  neutral: 'bg-secondary text-secondary-foreground border-border/70',
  accent: 'bg-primary/15 text-primary border-primary/30',
  outline: 'bg-transparent text-muted-foreground border-border',
  danger: 'bg-destructive/15 text-destructive border-destructive/30',
  success: 'bg-success/15 text-success border-success/30',
  warning: 'bg-warning/15 text-warning border-warning/30',
};

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
}

export function Badge({ className, tone = 'neutral', ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-tight transition-colors',
        toneMap[tone],
        className
      )}
      {...props}
    />
  );
}
