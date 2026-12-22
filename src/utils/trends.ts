import { DailyDataPoint } from '../types/health';
import { addDays, parseLocalDate } from './localDate';

export type TrendRange = 'week' | 'month' | 'quarter' | 'year' | 'all';

export const TREND_RANGES: { key: TrendRange; label: string }[] = [
  { key: 'week', label: 'W' },
  { key: 'month', label: 'M' },
  { key: 'quarter', label: '3M' },
  { key: 'year', label: 'Y' },
  { key: 'all', label: 'All' },
];

export interface TrendMetric {
  key: string;
  title: string;
  icon: string;
  unit: string;
  // null = nothing recorded that day, which leaves a gap instead of a zero
  get: (p: DailyDataPoint) => number | null;
  total?: boolean;  // buckets add up instead of averaging per day
  partial?: boolean; // today is still filling up, so leave it out of averages
  format: (v: number) => string;
}

const whole = (v: number) => Math.round(v).toLocaleString('en-US');
const positive = (v: number | undefined) => (v != null && v > 0 ? v : null);

export function formatHours(hours: number): string {
  const total = Math.round(hours * 60);
  return `${Math.floor(total / 60)}h ${String(total % 60).padStart(2, '0')}m`;
}

export const SLEEP_SCORE_METRIC: TrendMetric = {
  key: 'sleepScore', title: 'Sleep Score', icon: 'bed-outline', unit: '', get: p => positive(p.sleepScore), format: whole,
};
export const SLEEP_HOURS_METRIC: TrendMetric = {
  key: 'sleep', title: 'Sleep', icon: 'moon-outline', unit: '', get: p => positive(p.sleepHours), format: formatHours,
};

export const TREND_METRICS: TrendMetric[] = [
  SLEEP_SCORE_METRIC,
  SLEEP_HOURS_METRIC,
  { key: 'steps', title: 'Steps', icon: 'footsteps-outline', unit: '', get: p => positive(p.steps), partial: true, format: whole },
  { key: 'workouts', title: 'Workouts', icon: 'barbell-outline', unit: '', get: p => p.workouts ?? 0, total: true, partial: true, format: whole },
  { key: 'calories', title: 'Active Calories', icon: 'flame-outline', unit: 'kcal', get: p => positive(p.activeCalories), partial: true, format: whole },
  { key: 'distance', title: 'Distance', icon: 'navigate-outline', unit: 'km', get: p => positive(p.distanceKm), partial: true, format: v => v.toFixed(1) },
];

export interface TrendPoint {
  from: string;
  to: string;
  value: number | null;
}

export type BucketSize = 'day' | 'week' | 'month';

export interface TrendSeries {
  bucket: BucketSize;
  points: TrendPoint[];
  average: number | null; // per day, or per bucket for totals
}

const RANGE_DAYS: Record<Exclude<TrendRange, 'all'>, number> = { week: 7, month: 30, quarter: 91, year: 364 };

function bucketSize(range: TrendRange, metric: TrendMetric, days: number): BucketSize {
  if (range === 'all') return days > 730 ? 'month' : days > 120 ? 'week' : 'day';
  if (range === 'year') return 'week';
  // A line of daily zeros and ones says nothing, so workouts add up by week
  if (metric.total && range !== 'week') return 'week';
  return 'day';
}

export function rangeStart(range: TrendRange, today: string, firstDay: string): string {
  return range === 'all' ? firstDay : addDays(today, 1 - RANGE_DAYS[range]);
}

export function buildTrend(
  points: DailyDataPoint[],
  metric: TrendMetric,
  range: TrendRange,
  today: string
): TrendSeries {
  const first = points[0]?.date ?? today;
  let from = rangeStart(range, today, first);
  const days = Math.round((parseLocalDate(today).getTime() - parseLocalDate(from).getTime()) / 86400000) + 1;
  const bucket = bucketSize(range, metric, days);
  const byDate = new Map(points.map(p => [p.date, p]));

  // Whole weeks ending today, so the newest bucket is never a stub
  if (bucket === 'week') from = addDays(today, 1 - Math.max(1, Math.floor(days / 7)) * 7);

  const buckets: TrendPoint[] = [];
  const dailyValues: number[] = [];
  let start = from;
  while (start <= today) {
    let end = start;
    if (bucket === 'week') end = addDays(start, 6);
    if (bucket === 'month') {
      const d = parseLocalDate(start);
      end = addDays(start, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate() - d.getDate());
    }
    if (end > today) end = today;

    const values: number[] = [];
    for (let day = start; day <= end; day = addDays(day, 1)) {
      const p = byDate.get(day);
      const v = p ? metric.get(p) : null;
      if (v == null) continue;
      if (metric.partial && !metric.total && day === today && bucket !== 'day') continue;
      values.push(v);
      if (!(metric.partial && day === today)) dailyValues.push(v);
    }
    const sum = values.reduce((a, b) => a + b, 0);
    buckets.push({
      from: start,
      to: end,
      value: values.length === 0 ? null : metric.total ? sum : sum / values.length,
    });
    start = addDays(end, 1);
  }

  const forAverage = metric.total
    ? buckets.map(b => b.value).filter((v): v is number => v != null)
    : dailyValues;
  return {
    bucket,
    points: buckets,
    average: forAverage.length > 0 ? forAverage.reduce((a, b) => a + b, 0) / forAverage.length : null,
  };
}

const short = (key: string, withYear = false) =>
  parseLocalDate(key).toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(withYear ? { year: 'numeric' } : {}) });

export function trendPointLabel(p: TrendPoint, bucket: BucketSize): string {
  if (bucket === 'day') return parseLocalDate(p.from).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  if (bucket === 'month') return parseLocalDate(p.from).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  return `${short(p.from)} – ${short(p.to, true)}`;
}
