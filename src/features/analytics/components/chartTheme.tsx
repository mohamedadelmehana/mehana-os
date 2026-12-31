import * as React from 'react';

/**
 * Shared MEHANA OS dark-theme palette for Recharts visualizations.
 * Matches CSS variables in src/index.css.
 */
export const CHART_COLORS = {
  primary: '#F97316', // Primary Orange
  primaryLight: '#FDBA74', // Orange Light
  primaryDark: '#EA580C', // Orange Dark
  positive: '#16A34A', // Success Green (light mode)
  negative: '#DC2626', // Danger Red (light mode)
  warning: '#CA8A04', // Warning Amber (light mode)
  planned: '#A3A3A3', // Muted Neutral Gray
  learning: '#F97316', // Primary Orange
  grid: '#EAEAEA',
  axis: '#737373',
} as const;

export const CATEGORY_DONUT_PALETTE = [
  '#F97316', // Primary Orange
  '#FDBA74', // Orange Light
  '#16A34A', // Success Green
  '#CA8A04', // Warning Amber
  '#737373', // Secondary Gray
  '#EA580C', // Orange Dark
  '#A3A3A3', // Muted Gray
  '#DC2626', // Danger Red
] as const;

export interface ChartTooltipItem {
  name?: string;
  value?: string | number;
  color?: string;
  dataKey?: string | number;
}

interface DarkTooltipProps {
  active?: boolean;
  label?: string;
  payload?: ChartTooltipItem[];
  valueFormatter?: (value: string | number | undefined, name?: string) => string;
  labelFormatter?: (label: string) => string;
  extra?: React.ReactNode;
}

export function ChartTooltip({
  active,
  label,
  payload,
  valueFormatter,
  labelFormatter,
  extra,
}: DarkTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;

  return (
    <div className="min-w-[160px] rounded-lg border border-border bg-popover/95 px-3 py-2.5 text-xs shadow-lg shadow-neutral-900/5 backdrop-blur-sm">
      {label !== undefined && label !== '' ? (
        <div className="mb-1.5 border-b border-border/70 pb-1 font-mono text-[11px] font-medium text-foreground">
          {labelFormatter ? labelFormatter(String(label)) : label}
        </div>
      ) : null}
      <div className="space-y-1">
        {payload.map((entry, idx) => (
          <div
            key={`${entry.dataKey ?? entry.name ?? idx}`}
            className="flex items-center justify-between gap-4"
          >
            <span className="inline-flex items-center gap-1.5 text-muted-foreground">
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: entry.color ?? CHART_COLORS.primary }}
              />
              {entry.name}
            </span>
            <span className="font-mono font-medium text-foreground tabular-nums">
              {valueFormatter
                ? valueFormatter(entry.value, entry.name)
                : entry.value ?? '—'}
            </span>
          </div>
        ))}
      </div>
      {extra ? (
        <div className="mt-1.5 border-t border-border/70 pt-1 text-[10px] text-muted-foreground">
          {extra}
        </div>
      ) : null}
    </div>
  );
}
