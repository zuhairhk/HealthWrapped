import { RecapPeriod } from '../types/health';

export interface DateRange {
  start: Date;
  end: Date;
  label: string;
  dateRangeLabel: string;
}

export function getDateRangeForPeriod(period: RecapPeriod, year?: number): DateRange {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);

  if (period === 'week') {
    const start = new Date(today);
    start.setDate(today.getDate() - 6);
    start.setHours(0, 0, 0, 0);
    return {
      start,
      end: today,
      label: 'Your last 7 days',
      dateRangeLabel: `${formatShortDate(start)} - ${formatShortDate(today)}`,
    };
  }

  if (period === 'month') {
    const start = new Date(today);
    start.setDate(today.getDate() - 29);
    start.setHours(0, 0, 0, 0);
    return {
      start,
      end: today,
      label: 'Your last 30 days',
      dateRangeLabel: `${formatShortDate(start)} - ${formatShortDate(today)}`,
    };
  }

  // year
  const y = year ?? now.getFullYear();
  const start = new Date(y, 0, 1);
  const end = new Date(y, 11, 31, 23, 59, 59);
  return {
    start,
    end,
    label: `Your ${y} in health`,
    dateRangeLabel: `Jan 1 - Dec 31, ${y}`,
  };
}

export function getPreviousDateRange(period: RecapPeriod, current: DateRange): DateRange {
  const days = Math.round((current.end.getTime() - current.start.getTime()) / 86400000) + 1;
  const end = new Date(current.start.getTime() - 86400000);
  const start = new Date(end);
  start.setDate(end.getDate() - days + 1);
  start.setHours(0, 0, 0, 0);
  end.setHours(23, 59, 59, 999);
  return { start, end, label: 'Previous period', dateRangeLabel: '' };
}

function formatShortDate(d: Date): string {
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
