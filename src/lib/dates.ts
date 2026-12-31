import { WEEK_START_INDEX } from '@/lib/constants';
import type { WeekStartDay } from '@/types/database';

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Returns today's calendar date (YYYY-MM-DD) in the user's configured IANA timezone.
 * Falls back safely to UTC if the supplied timezone string is invalid.
 */
export function getTodayInTimezone(
  timezone: string = 'Africa/Cairo',
  referenceDate: Date = new Date()
): string {
  try {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    const parts = formatter.formatToParts(referenceDate);
    const year = parts.find((p) => p.type === 'year')?.value;
    const month = parts.find((p) => p.type === 'month')?.value;
    const day = parts.find((p) => p.type === 'day')?.value;
    if (year && month && day) {
      return `${year}-${month}-${day}`;
    }
  } catch {
    // Invalid timezone fallback handled below.
  }
  const y = referenceDate.getUTCFullYear();
  const m = String(referenceDate.getUTCMonth() + 1).padStart(2, '0');
  const d = String(referenceDate.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Parses a YYYY-MM-DD string into a UTC Date at 00:00:00Z.
 * Using UTC avoids DST and local-timezone off-by-one weekday bugs.
 */
export function parseDateStringUTC(dateIso: string): Date {
  const match = DATE_RE.exec(dateIso);
  if (!match) {
    throw new Error(`Invalid date string: ${dateIso}`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  return new Date(Date.UTC(year, month, day));
}

export function formatDateStringUTC(date: Date): string {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Day of week from YYYY-MM-DD: 0 = Sunday ... 6 = Saturday.
 * Matches PostgreSQL habits.schedule_days convention.
 */
export function getDayOfWeekFromDateString(dateIso: string): number {
  return parseDateStringUTC(dateIso).getUTCDay();
}

export function addDaysToDateString(dateIso: string, days: number): string {
  const d = parseDateStringUTC(dateIso);
  d.setUTCDate(d.getUTCDate() + days);
  return formatDateStringUTC(d);
}

export function diffDateStrings(fromIso: string, toIso: string): number {
  const fromMs = parseDateStringUTC(fromIso).getTime();
  const toMs = parseDateStringUTC(toIso).getTime();
  return Math.round((toMs - fromMs) / 86_400_000);
}

export function getWeekStartDateString(
  dateIso: string,
  weekStartsOn: WeekStartDay = 'saturday'
): string {
  const dow = getDayOfWeekFromDateString(dateIso);
  const startIndex = WEEK_START_INDEX[weekStartsOn];
  const offset = (dow - startIndex + 7) % 7;
  return addDaysToDateString(dateIso, -offset);
}

export function getMonthPrefix(dateIso: string): string {
  return dateIso.slice(0, 7);
}

export function getMonthStartDateString(dateIso: string): string {
  return `${dateIso.slice(0, 7)}-01`;
}

export function getMonthEndDateString(dateIso: string): string {
  const d = parseDateStringUTC(getMonthStartDateString(dateIso));
  d.setUTCMonth(d.getUTCMonth() + 1, 0);
  return formatDateStringUTC(d);
}

export function getMonthDateStrings(dateIso: string): string[] {
  const start = getMonthStartDateString(dateIso);
  const end = getMonthEndDateString(dateIso);
  const days: string[] = [];
  let cursor = start;
  while (cursor <= end) {
    days.push(cursor);
    cursor = addDaysToDateString(cursor, 1);
  }
  return days;
}

export function formatShortDate(dateIso: string): string {
  const d = parseDateStringUTC(dateIso);
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(d);
}

export function formatLongDate(dateIso: string): string {
  const d = parseDateStringUTC(dateIso);
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(d);
}

export function formatMonthYear(monthPrefixOrDate: string): string {
  const iso = monthPrefixOrDate.length === 7 ? `${monthPrefixOrDate}-01` : monthPrefixOrDate;
  const d = parseDateStringUTC(iso);
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(d);
}
