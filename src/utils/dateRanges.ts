import { RecapPeriod } from '../types/health';

export interface DateRange {
  start: Date;
  end: Date;
  label: string;
}

// back: how many periods before the current one
export function getDateRangeForPeriod(period: RecapPeriod, back = 0): DateRange {
  const now = new Date();

  if (period === 'year') {
    const y = now.getFullYear() - back;
    return { start: new Date(y, 0, 1), end: new Date(y, 11, 31, 23, 59, 59), label: String(y) };
  }

  const days = period === 'week' ? 7 : 30;
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate() - days * back, 23, 59, 59);
  const start = new Date(end.getFullYear(), end.getMonth(), end.getDate() - days + 1);
  const label = back === 0 ? `Last ${days} days` : `${formatDay(start, now)} \u2013 ${formatDay(end, now)}`;
  return { start, end, label };
}

export function getPreviousDateRange(period: RecapPeriod, current: DateRange): DateRange {
  if (period === 'year') {
    const y = current.start.getFullYear() - 1;
    const now = new Date();
    // While the year is in progress, compare against the same part of last year
    const end = current.end > now
      ? new Date(y, now.getMonth(), now.getDate(), 23, 59, 59, 999)
      : new Date(y, 11, 31, 23, 59, 59, 999);
    return { start: new Date(y, 0, 1), end, label: 'Previous period' };
  }

  // current.end is 23:59:59, so this rounds to the exact number of days
  const days = Math.round((current.end.getTime() - current.start.getTime()) / 86400000);
  const end = new Date(current.start);
  end.setDate(end.getDate() - 1);
  const start = new Date(end);
  start.setDate(end.getDate() - days + 1);
  start.setHours(0, 0, 0, 0);
  end.setHours(23, 59, 59, 999);
  return { start, end, label: 'Previous period' };
}

// Wrapped looks back at last year through January, then shows the current year
export function defaultWrappedYear(now: Date): number {
  return now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();
}

// The year only shows when it isn't this one
function formatDay(d: Date, now: Date): string {
  const year = d.getFullYear() === now.getFullYear() ? undefined : 'numeric';
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year });
}
