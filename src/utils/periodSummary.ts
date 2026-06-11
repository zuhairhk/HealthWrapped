import {
  DailyDataPoint,
  Insight,
  PeriodSummary,
  RecapPeriod,
  TrendBucket,
  WorkoutSample,
} from '../types/health';
import { DateRange } from './dateRanges';

// ─── Build daily points from raw arrays ──────────────────────────────────────

export function buildDailyPoints(
  stepsArr: { date: string; value: number }[],
  distanceArr: { date: string; value: number }[],
  caloriesArr: { date: string; value: number }[],
  exerciseArr: { date: string; value: number }[],
  hrArr: { date: string; value: number }[],
  rhrArr: { date: string; value: number }[],
  sleepArr: { date: string; value: number; start: string; end: string }[]
): DailyDataPoint[] {
  const map = new Map<string, DailyDataPoint>();

  const ensure = (date: string): DailyDataPoint => {
    if (!map.has(date)) {
      map.set(date, {
        date,
        steps: 0,
        distanceKm: 0,
        activeCalories: 0,
        exerciseMinutes: 0,
      });
    }
    return map.get(date)!;
  };

  stepsArr.forEach(({ date, value }) => { ensure(date).steps += value; });
  distanceArr.forEach(({ date, value }) => { ensure(date).distanceKm += value; });
  caloriesArr.forEach(({ date, value }) => { ensure(date).activeCalories += value; });
  exerciseArr.forEach(({ date, value }) => { ensure(date).exerciseMinutes += value; });

  // averages for HR
  const hrSums = new Map<string, { sum: number; count: number }>();
  hrArr.forEach(({ date, value }) => {
    const cur = hrSums.get(date) ?? { sum: 0, count: 0 };
    hrSums.set(date, { sum: cur.sum + value, count: cur.count + 1 });
  });
  hrSums.forEach((v, date) => { ensure(date).avgHeartRate = v.sum / v.count; });

  const rhrSums = new Map<string, { sum: number; count: number }>();
  rhrArr.forEach(({ date, value }) => {
    const cur = rhrSums.get(date) ?? { sum: 0, count: 0 };
    rhrSums.set(date, { sum: cur.sum + value, count: cur.count + 1 });
  });
  rhrSums.forEach((v, date) => { ensure(date).restingHR = v.sum / v.count; });

  // sleep — accumulate asleep hours. HKCategoryValueSleepAnalysis:
  // 1 = asleepUnspecified, 3 = asleepCore, 4 = asleepDeep, 5 = asleepREM
  sleepArr
    .filter(s => s.value === 1 || s.value === 3 || s.value === 4 || s.value === 5)
    .forEach(s => {
      const hours = (new Date(s.end).getTime() - new Date(s.start).getTime()) / 3600000;
      const pt = ensure(s.date);
      pt.sleepHours = (pt.sleepHours ?? 0) + hours;
      if (s.value === 4 || s.value === 5) {
        pt.deepRemHours = (pt.deepRemHours ?? 0) + hours;
      }
    });

  return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
}

// ─── Filter to date range ─────────────────────────────────────────────────────

export function filterToRange(
  points: DailyDataPoint[],
  start: Date,
  end: Date
): DailyDataPoint[] {
  const startStr = start.toISOString().split('T')[0];
  const endStr = end.toISOString().split('T')[0];
  return points.filter(p => p.date >= startStr && p.date <= endStr);
}

// ─── Trend buckets ────────────────────────────────────────────────────────────

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * Sleep score (0-100) from Apple Health sleep data.
 * Apple provides sleep stages but no score, so we derive one:
 *  - 70 pts duration: full marks at 8h, proportional below.
 *  - 30 pts quality: deep + REM share of sleep, full marks at 35%+
 *    (typical healthy range). Falls back to duration when the device
 *    didn't record stages.
 */
export function sleepScoreFor(hours: number, deepRemHours?: number): number {
  if (hours <= 0) return 0;
  const durationPart = Math.min(hours / 8, 1) * 70;
  const qualityPart = deepRemHours != null && deepRemHours > 0
    ? Math.min((deepRemHours / hours) / 0.35, 1) * 30
    : Math.min(hours / 8, 1) * 30;
  return Math.round(durationPart + qualityPart);
}

function bucketAvg(pts: DailyDataPoint[], label: string, date: string): TrendBucket {
  if (pts.length === 0) return { label, date, steps: 0, calories: 0, exerciseMinutes: 0, sleepHours: 0, sleepScore: 0 };
  const sleepPts = pts.filter(p => p.sleepHours != null && (p.sleepHours ?? 0) > 0);
  return {
    label,
    date,
    steps: Math.round(pts.reduce((s, p) => s + p.steps, 0) / pts.length),
    calories: Math.round(pts.reduce((s, p) => s + p.activeCalories, 0) / pts.length),
    exerciseMinutes: Math.round(pts.reduce((s, p) => s + p.exerciseMinutes, 0) / pts.length),
    sleepHours: sleepPts.length > 0
      ? parseFloat((sleepPts.reduce((s, p) => s + (p.sleepHours ?? 0), 0) / sleepPts.length).toFixed(1))
      : 0,
    sleepScore: sleepPts.length > 0
      ? Math.round(sleepPts.reduce((s, p) => s + sleepScoreFor(p.sleepHours ?? 0, p.deepRemHours), 0) / sleepPts.length)
      : 0,
  };
}

export function calculateTrendBuckets(
  points: DailyDataPoint[],
  period: RecapPeriod
): TrendBucket[] {
  if (period === 'week') {
    // 7 daily buckets
    const sorted = [...points].sort((a, b) => a.date.localeCompare(b.date));
    const last7 = sorted.slice(-7);
    return last7.map(p => {
      const d = new Date(p.date + 'T00:00:00');
      return bucketAvg([p], DAY_NAMES[d.getDay()], p.date);
    });
  }

  if (period === 'month') {
    // 6 buckets of ~5 days each
    const sorted = [...points].sort((a, b) => a.date.localeCompare(b.date));
    const last30 = sorted.slice(-30);
    const buckets: TrendBucket[] = [];
    const chunkSize = 5;
    for (let i = 0; i < 6; i++) {
      const chunk = last30.slice(i * chunkSize, (i + 1) * chunkSize);
      if (chunk.length === 0) continue;
      const d = new Date(chunk[0].date + 'T00:00:00');
      const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      buckets.push(bucketAvg(chunk, label, chunk[0].date));
    }
    return buckets;
  }

  // year — 12 monthly buckets
  const byMonth = new Map<number, DailyDataPoint[]>();
  for (let m = 0; m < 12; m++) byMonth.set(m, []);
  points.forEach(p => {
    const m = new Date(p.date + 'T00:00:00').getMonth();
    byMonth.get(m)!.push(p);
  });
  return Array.from({ length: 12 }, (_, i) => {
    const pts = byMonth.get(i) ?? [];
    const date = pts[0]?.date ?? `${new Date().getFullYear()}-${String(i + 1).padStart(2, '0')}-01`;
    return bucketAvg(pts, MONTH_NAMES[i], date);
  });
}

// ─── Insights ─────────────────────────────────────────────────────────────────

export function generateInsights(
  points: DailyDataPoint[],
  workouts: WorkoutSample[],
  period: RecapPeriod,
  extra: {
    stepsChangePercent: number | null;
    longestStreak: number;
  }
): Insight[] {
  const insights: Insight[] = [];

  if (points.length === 0) return insights;

  // Best step day
  const bestPt = [...points].sort((a, b) => b.steps - a.steps)[0];
  if (bestPt && bestPt.steps > 0) {
    const d = new Date(bestPt.date + 'T00:00:00');
    const label = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    insights.push({
      id: 'best_step_day',
      icon: 'trophy-outline', tint: '#FF9F0A',
      text: `Your best day was ${label} with ${Math.round(bestPt.steps).toLocaleString()} steps`,
    });
  }

  // Workout count
  if (workouts.length > 0) {
    const periodWord = period === 'week' ? 'week' : period === 'month' ? 'month' : 'year';
    insights.push({
      id: 'workout_count',
      icon: 'barbell-outline', tint: '#7C6CFF',
      text: `You completed ${workouts.length} workout${workouts.length !== 1 ? 's' : ''} this ${periodWord}`,
    });
  }

  // Sleep
  const sleepPts = points.filter(p => p.sleepHours != null && (p.sleepHours ?? 0) > 0);
  if (sleepPts.length > 0) {
    const avg = sleepPts.reduce((s, p) => s + (p.sleepHours ?? 0), 0) / sleepPts.length;
    insights.push({
      id: 'sleep',
      icon: 'moon-outline', tint: '#BF5AF2',
      text: `You averaged ${avg.toFixed(1)} hours of sleep per night`,
    });
  }

  // Streak
  if (extra.longestStreak > 1) {
    insights.push({
      id: 'streak',
      icon: 'flame-outline', tint: '#FF9F0A',
      text: `Your longest active streak was ${extra.longestStreak} day${extra.longestStreak !== 1 ? 's' : ''}`,
    });
  }

  // Comparison
  if (extra.stepsChangePercent !== null) {
    const dir = extra.stepsChangePercent >= 0 ? 'up' : 'down';
    const pct = Math.abs(Math.round(extra.stepsChangePercent));
    insights.push({
      id: 'comparison',
      icon: extra.stepsChangePercent >= 0 ? 'trending-up-outline' : 'trending-down-outline', tint: extra.stepsChangePercent >= 0 ? '#30D158' : '#FF453A',
      text: `Your steps are ${dir} ${pct}% vs the previous period`,
    });
  }

  // Most active day of week
  const fullDayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const weekdaySums = new Array(7).fill(0);
  const weekdayCounts = new Array(7).fill(0);
  points.forEach(p => {
    const dow = new Date(p.date + 'T00:00:00').getDay();
    weekdaySums[dow] += p.steps;
    weekdayCounts[dow]++;
  });
  let bestDow = 0, bestDowAvg = 0;
  for (let i = 0; i < 7; i++) {
    const avg = weekdayCounts[i] > 0 ? weekdaySums[i] / weekdayCounts[i] : 0;
    if (avg > bestDowAvg) { bestDowAvg = avg; bestDow = i; }
  }
  if (bestDowAvg > 0 && points.length >= 7) {
    insights.push({
      id: 'most_active_dow',
      icon: 'calendar-outline', tint: '#40C8E0',
      text: `${fullDayNames[bestDow]} is your most active day of the week`,
    });
  }

  return insights.slice(0, 5);
}

// ─── Period summary ───────────────────────────────────────────────────────────

export function calculatePeriodSummary(
  points: DailyDataPoint[],
  prevPoints: DailyDataPoint[],
  workouts: WorkoutSample[],
  prevWorkouts: WorkoutSample[],
  period: RecapPeriod,
  range: DateRange,
  vo2Max?: number,
  totalFlights = 0
): PeriodSummary {
  const totalSteps = Math.round(points.reduce((s, p) => s + p.steps, 0));
  const totalCals = points.reduce((s, p) => s + p.activeCalories, 0);
  const totalDist = points.reduce((s, p) => s + p.distanceKm, 0);
  const totalExercise = points.reduce((s, p) => s + p.exerciseMinutes, 0);

  const daysWithSteps = points.filter(p => p.steps > 0);
  const avgDailySteps = daysWithSteps.length > 0
    ? Math.round(totalSteps / daysWithSteps.length)
    : 0;

  const sleepPts = points.filter(p => p.sleepHours != null && (p.sleepHours ?? 0) > 0);
  const avgSleep = sleepPts.length > 0
    ? parseFloat((sleepPts.reduce((s, p) => s + (p.sleepHours ?? 0), 0) / sleepPts.length).toFixed(1))
    : null;

  const rhrPts = points.filter(p => p.restingHR != null);
  const avgRHR = rhrPts.length > 0
    ? Math.round(rhrPts.reduce((s, p) => s + (p.restingHR ?? 0), 0) / rhrPts.length)
    : null;

  const bestPt = daysWithSteps.length > 0
    ? daysWithSteps.reduce((best, p) => p.steps > best.steps ? p : best, daysWithSteps[0])
    : null;

  const longestWorkout = workouts.length > 0
    ? workouts.reduce((best, w) => w.duration > best.duration ? w : best, workouts[0])
    : null;

  // Streak calculation
  const sorted = [...points].sort((a, b) => a.date.localeCompare(b.date));
  let longestStreak = 0, tempStreak = 0;
  const threshold = period === 'week' ? 5000 : 7500;
  sorted.forEach(p => {
    if (p.steps >= threshold) { tempStreak++; longestStreak = Math.max(longestStreak, tempStreak); }
    else { tempStreak = 0; }
  });

  // Change percentages
  const prevSteps = prevPoints.reduce((s, p) => s + p.steps, 0);
  const prevCals = prevPoints.reduce((s, p) => s + p.activeCalories, 0);
  const stepsChangePercent = prevSteps > 0
    ? parseFloat((((totalSteps - prevSteps) / prevSteps) * 100).toFixed(1))
    : null;
  const caloriesChangePercent = prevCals > 0
    ? parseFloat((((totalCals - prevCals) / prevCals) * 100).toFixed(1))
    : null;
  const workoutsChangePercent = prevWorkouts.length > 0
    ? parseFloat((((workouts.length - prevWorkouts.length) / prevWorkouts.length) * 100).toFixed(1))
    : null;

  const trendBuckets = calculateTrendBuckets(points, period);
  const insights = generateInsights(points, workouts, period, { stepsChangePercent, longestStreak });

  return {
    period,
    startDate: range.start,
    endDate: range.end,
    label: range.label,
    dateRangeLabel: range.dateRangeLabel,
    totalSteps,
    avgDailySteps,
    totalDistanceKm: parseFloat(totalDist.toFixed(1)),
    totalActiveCalories: Math.round(totalCals),
    totalExerciseMinutes: Math.round(totalExercise),
    totalWorkouts: workouts.length,
    totalFlights: Math.round(totalFlights),
    avgSleepHours: avgSleep,
    sleepScore: sleepPts.length > 0
      ? Math.round(sleepPts.reduce((sc, p) => sc + sleepScoreFor(p.sleepHours ?? 0, p.deepRemHours), 0) / sleepPts.length)
      : null,
    avgRestingHR: avgRHR,
    vo2Max: vo2Max ?? null,
    bestStepDay: bestPt ? { date: bestPt.date, steps: Math.round(bestPt.steps) } : null,
    longestWorkout,
    trendBuckets,
    insights,
    stepsChangePercent,
    caloriesChangePercent,
    workoutsChangePercent,
  };
}

