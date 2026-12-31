import * as React from 'react';

export function formatElapsedHms(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

export function getElapsedSeconds(startedAt: string | null | undefined, endMs: number = Date.now()): number {
  if (!startedAt) return 0;
  const startMs = Date.parse(startedAt);
  if (Number.isNaN(startMs)) return 0;
  return Math.max(0, Math.floor((endMs - startMs) / 1000));
}

/**
 * Derives elapsed time strictly from the persisted started_at timestamp
 * so the counter stays accurate across route changes, tab sleeps, and refreshes.
 */
export function useElapsedTimer(startedAt: string | null | undefined): {
  seconds: number;
  formatted: string;
} {
  const [seconds, setSeconds] = React.useState<number>(() =>
    getElapsedSeconds(startedAt)
  );

  React.useEffect(() => {
    if (!startedAt) {
      setSeconds(0);
      return;
    }

    const sync = () => setSeconds(getElapsedSeconds(startedAt));
    sync();
    const id = window.setInterval(sync, 1000);
    return () => window.clearInterval(id);
  }, [startedAt]);

  return {
    seconds,
    formatted: formatElapsedHms(seconds),
  };
}
