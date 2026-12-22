import { DailySummary, MonthlySummary, PersonalRecords, Streaks, WorkoutSample, WorkoutTypeBreakdown, YearlySummary } from '../types/health';
import { localDateKey, parseLocalDate } from './localDate';
import { buildSleepNights, RawSleepSample } from './sleep';
import { dedupeWorkouts } from './workouts';

interface RawData {
  steps: { date: string; value: number }[];
  distance: { date: string; value: number }[];
  calories: { date: string; value: number }[];
  heartRate: { date: string; value: number }[];
  restingHR: { date: string; value: number }[];
  sleep: RawSleepSample[];
  workouts: WorkoutSample[];
  vo2Max?: number;
  exercise?: { date: string; value: number }[];
  flights?: { date: string; value: number }[];
  maxHeartRate?: number;
}

function groupByDate<T extends { date: string; value: number }>(items: T[]): Map<string, number> {
  const map = new Map<string, number>();
  items.forEach(item => {
    map.set(item.date, (map.get(item.date) ?? 0) + item.value);
  });
  return map;
}

function avgByDate<T extends { date: string; value: number }>(items: T[]): Map<string, number> {
  const sums = new Map<string, number>();
  const counts = new Map<string, number>();
  items.forEach(item => {
    sums.set(item.date, (sums.get(item.date) ?? 0) + item.value);
    counts.set(item.date, (counts.get(item.date) ?? 0) + 1);
  });
  const result = new Map<string, number>();
  sums.forEach((sum, date) => result.set(date, sum / (counts.get(date) ?? 1)));
  return result;
}

const SUMMARY_TTL_MS = 15 * 60 * 1000;

// A summary only stops changing once it was saved after that year ended
export function isYearlySummaryFresh(year: number, cachedAt: number, now: number): boolean {
  const isFinal = cachedAt >= new Date(year + 1, 0, 2).getTime();
  return isFinal || now - cachedAt < SUMMARY_TTL_MS;
}

export function buildYearlySummaryFromRaw(year: number, raw: RawData): YearlySummary {
  const workouts = dedupeWorkouts(raw.workouts);
  const stepsMap = groupByDate(raw.steps);
  const distanceMap = groupByDate(raw.distance);
  const caloriesMap = groupByDate(raw.calories);
  const exerciseMap = raw.exercise ? groupByDate(raw.exercise) : new Map<string, number>();
  const hrMap = avgByDate(raw.heartRate);
  const rhrMap = avgByDate(raw.restingHR);
  const sleepNights = buildSleepNights(raw.sleep);

  // Build all dates in year
  const allDates: string[] = [];
  const d = new Date(year, 0, 1);
  while (d.getFullYear() === year) {
    allDates.push(localDateKey(d));
    d.setDate(d.getDate() + 1);
  }

  const dailyData: DailySummary[] = allDates.map(date => ({
    date,
    steps: stepsMap.get(date) ?? 0,
    distance: distanceMap.get(date) ?? 0,
    activeCalories: caloriesMap.get(date) ?? 0,
    exerciseMinutes: exerciseMap.get(date) ?? 0,
    flightsClimbed: 0,
    avgHeartRate: hrMap.get(date),
    restingHeartRate: rhrMap.get(date),
    sleepHours: sleepNights.get(date)?.hours,
  }));

  const daysWithData = dailyData.filter(d => d.steps > 0);
  const totalSteps = dailyData.reduce((s, d) => s + d.steps, 0);
  const totalDistance = dailyData.reduce((s, d) => s + d.distance, 0);
  const totalCalories = dailyData.reduce((s, d) => s + d.activeCalories, 0);

  const bestDay = [...dailyData].sort((a, b) => b.steps - a.steps)[0];
  const worstDay = daysWithData.length > 0 ? daysWithData.sort((a, b) => a.steps - b.steps)[0] : dailyData[0];

  // Monthly summaries
  const monthlyData: MonthlySummary[] = Array.from({ length: 12 }, (_, i) => {
    const monthDays = dailyData.filter(d => parseLocalDate(d.date).getMonth() === i);
    const monthWorkouts = workouts.filter(w => new Date(w.startDate).getMonth() === i);
    const monthSteps = monthDays.reduce((s, d) => s + d.steps, 0);
    const monthDaysWithSteps = monthDays.filter(d => d.steps > 0);
    const sleepDays = monthDays.filter(d => d.sleepHours);
    const hrDays = monthDays.filter(d => d.restingHeartRate);
    return {
      month: i + 1,
      year,
      totalSteps: monthSteps,
      avgDailySteps: Math.round(monthSteps / (monthDaysWithSteps.length || 1)),
      totalDistance: parseFloat(monthDays.reduce((s, d) => s + d.distance, 0).toFixed(1)),
      totalCalories: monthDays.reduce((s, d) => s + d.activeCalories, 0),
      totalExerciseMinutes: monthDays.reduce((s, d) => s + d.exerciseMinutes, 0),
      workoutCount: monthWorkouts.length,
      avgSleepHours: sleepDays.length > 0
        ? parseFloat((sleepDays.reduce((s, d) => s + (d.sleepHours ?? 0), 0) / sleepDays.length).toFixed(1))
        : 0,
      avgRestingHeartRate: hrDays.length > 0
        ? Math.round(hrDays.reduce((s, d) => s + (d.restingHeartRate ?? 0), 0) / hrDays.length)
        : undefined,
    };
  });

  const mostActiveMonth = monthlyData.reduce((best, m) => m.totalSteps > best.totalSteps ? m : best, monthlyData[0]);

  // Workout breakdown
  const typeMap: Record<string, { count: number; totalMinutes: number; totalCalories: number; activityType: number }> = {};
  workouts.forEach(w => {
    if (!typeMap[w.type]) typeMap[w.type] = { count: 0, totalMinutes: 0, totalCalories: 0, activityType: w.activityType };
    typeMap[w.type].count++;
    typeMap[w.type].totalMinutes += w.duration;
    typeMap[w.type].totalCalories += w.calories ?? 0;
  });
  const workoutTypeBreakdown: WorkoutTypeBreakdown[] = Object.entries(typeMap)
    .map(([type, data]) => ({ type, ...data }))
    .sort((a, b) => b.count - a.count);

  // Streaks
  let longestStepStreak = 0, currentStepStreak = 0, tempStreak = 0;
  dailyData.forEach(d => {
    if (d.steps >= 10000) { tempStreak++; longestStepStreak = Math.max(longestStepStreak, tempStreak); }
    else tempStreak = 0;
  });
  for (let i = dailyData.length - 1; i >= 0; i--) {
    if (dailyData[i].steps >= 10000) currentStepStreak++;
    else break;
  }

  // Sleep consistency
  const sleepDays = dailyData.filter(d => d.sleepHours);
  const avgSleep = sleepDays.length > 0 ? sleepDays.reduce((s, d) => s + (d.sleepHours ?? 0), 0) / sleepDays.length : 0;
  const variance = sleepDays.length > 0
    ? sleepDays.reduce((s, d) => s + Math.pow((d.sleepHours ?? 0) - avgSleep, 2), 0) / sleepDays.length
    : 0;
  const sleepConsistencyScore = Math.max(0, Math.min(100, Math.round(100 - variance * 15)));

  const longestWorkout = workouts.length > 0
    ? workouts.reduce((best, w) => w.duration > best.duration ? w : best, workouts[0])
    : null;
  const mostCaloriesWorkout = workouts.length > 0
    ? workouts.reduce((best, w) => (w.calories ?? 0) > (best.calories ?? 0) ? w : best, workouts[0])
    : null;

  const allHR = dailyData.filter(d => d.restingHeartRate);
  const avgRHR = allHR.length > 0
    ? Math.round(allHR.reduce((s, d) => s + (d.restingHeartRate ?? 0), 0) / allHR.length)
    : undefined;

  const highCalDay = [...dailyData].sort((a, b) => b.activeCalories - a.activeCalories)[0];

  // Sleep extremes — only count nights with at least 1.5h so naps don't win "shortest"
  const fullNights = dailyData.filter(d => (d.sleepHours ?? 0) >= 1.5);
  const longestSleepDay = fullNights.length > 0
    ? fullNights.reduce((best, d) => (d.sleepHours ?? 0) > (best.sleepHours ?? 0) ? d : best, fullNights[0])
    : null;
  const shortestSleepDay = fullNights.length > 0
    ? fullNights.reduce((worst, d) => (d.sleepHours ?? 0) < (worst.sleepHours ?? 0) ? d : worst, fullNights[0])
    : null;

  // Typical bed and wake times, from full nights only
  const timedNights = [...sleepNights.values()].filter(n => n.hours >= 1.5 && n.bedtimeMinutes != null && n.wakeMinutes != null);
  const avgBedtimeMinutes = timedNights.length > 0
    ? Math.round(timedNights.reduce((sum, n) => sum + (n.bedtimeMinutes ?? 0), 0) / timedNights.length)
    : undefined;
  const avgWakeMinutes = timedNights.length > 0
    ? Math.round(timedNights.reduce((sum, n) => sum + (n.wakeMinutes ?? 0), 0) / timedNights.length)
    : undefined;

  // Fastest running pace — runs of at least 1 km so short fragments don't count
  const runs = workouts.filter(w => w.type === 'Running' && (w.distance ?? 0) >= 1 && w.duration > 0);
  const fastestRun = runs.length > 0
    ? runs.reduce((best, w) =>
        (w.duration / (w.distance ?? 1)) < (best.duration / (best.distance ?? 1)) ? w : best, runs[0])
    : null;

  return {
    year,
    totalSteps,
    avgDailySteps: daysWithData.length > 0 ? Math.round(totalSteps / daysWithData.length) : 0,
    totalDistance: parseFloat(totalDistance.toFixed(1)),
    totalActiveCalories: Math.round(totalCalories),
    totalExerciseMinutes: dailyData.reduce((s, d) => s + d.exerciseMinutes, 0),
    totalWorkouts: workouts.length,
    totalFlightsClimbed: Math.round((raw.flights ?? []).reduce((sum, f) => sum + f.value, 0)),
    avgSleepHours: parseFloat(avgSleep.toFixed(1)),
    sleepConsistencyScore,
    avgRestingHeartRate: avgRHR,
    vo2Max: raw.vo2Max,
    bestStepDay: { date: bestDay?.date ?? '', value: bestDay?.steps ?? 0 },
    worstStepDay: { date: worstDay?.date ?? '', value: worstDay?.steps ?? 0 },
    longestSleep: longestSleepDay
      ? { date: longestSleepDay.date, value: parseFloat((longestSleepDay.sleepHours ?? 0).toFixed(1)) }
      : undefined,
    shortestSleep: shortestSleepDay
      ? { date: shortestSleepDay.date, value: parseFloat((shortestSleepDay.sleepHours ?? 0).toFixed(1)) }
      : undefined,
    avgBedtimeMinutes,
    avgWakeMinutes,
    maxHeartRate: raw.maxHeartRate ? Math.round(raw.maxHeartRate) : undefined,
    fastestPace: fastestRun
      ? { minPerKm: fastestRun.duration / (fastestRun.distance ?? 1), date: fastestRun.startDate }
      : undefined,
    longestWorkout,
    mostCaloriesWorkout,
    mostActiveMonth: mostActiveMonth.month,
    workoutTypeBreakdown,
    streaks: { longestStepStreak, longestWorkoutStreak: 0, currentStepStreak, currentWorkoutStreak: 0 },
    personalRecords: {
      highestStepDay: { date: bestDay?.date ?? '', value: bestDay?.steps ?? 0 },
      longestWorkoutMinutes: longestWorkout?.duration ?? 0,
      highestCalorieDay: { date: highCalDay?.date ?? '', value: highCalDay?.activeCalories ?? 0 },
      bestMonth: { month: mostActiveMonth.month, steps: mostActiveMonth.totalSteps },
    },
    monthlyData,
  };
}

export function formatNumber(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return n.toString();
}

// Minutes from local midnight (negative = evening before) to "10:50 PM"
export function formatClockMinutes(minutes: number): string {
  const m = ((Math.round(minutes) % 1440) + 1440) % 1440;
  const h24 = Math.floor(m / 60);
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m % 60).padStart(2, '0')} ${h24 < 12 ? 'AM' : 'PM'}`;
}

export function formatDistance(km: number): string {
  return `${km.toFixed(1)} km`;
}

export function monthName(month: number): string {
  return new Date(2000, month - 1, 1).toLocaleString('default', { month: 'long' });
}

export function workoutTypeIcon(type: string): string {
  const map: Record<string, string> = {
    Running: '🏃',
    Walking: '🚶',
    Cycling: '🚴',
    HIIT: '⚡',
    'Strength Training': '🏋️',
    Swimming: '🏊',
    Yoga: '🧘',
  };
  return map[type] ?? '💪';
}
