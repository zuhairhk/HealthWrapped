/**
 * HealthKit service using @kingstinct/react-native-healthkit.
 *
 * iOS setup:
 *  1. Xcode → Target → Signing & Capabilities → + HealthKit
 *  2. Info.plist: NSHealthShareUsageDescription + NSHealthUpdateUsageDescription
 */

import { Platform } from 'react-native';
import { HealthPermissionStatus, WorkoutSample, YearlySummary } from '../types/health';
import { generateMockWorkouts, generateMockYearlySummary } from '../data/mockData';
import { generateShowcaseYearlySummary } from '../data/showcaseData';
import { buildYearlySummaryFromRaw } from '../utils/summaryCalculations';
import { localDateKey } from '../utils/localDate';
import { RawSleepSample } from '../utils/sleep';

export interface DailyDataResult {
  steps: { date: string; value: number }[];
  distance: { date: string; value: number }[];
  calories: { date: string; value: number }[];
  exercise: { date: string; value: number }[];
  heartRate: { date: string; value: number }[];
  restingHR: { date: string; value: number }[];
  sleep: RawSleepSample[];
  workouts: WorkoutSample[];
  flights: { date: string; value: number }[];
}

// Fixed demo year for screen recordings. Inlined at bundle time, so it is only
// on in a build made with EXPO_PUBLIC_TEMPO_SHOWCASE=1. Never set it for EAS/App Store builds.
export const SHOWCASE_MODE = process.env.EXPO_PUBLIC_TEMPO_SHOWCASE === '1';

export const IS_MOCK_MODE = Platform.OS !== 'ios' || SHOWCASE_MODE;

let HK: any = null;
function getHK() {
  if (!HK) {
    try { HK = require('@kingstinct/react-native-healthkit'); } catch (e) { console.warn('[HK] unavailable', e); }
  }
  return HK;
}

// HKWorkoutActivityType enum → friendly name
const WORKOUT_NAMES: Record<number, string> = {
  13: 'Cycling',
  16: 'Elliptical',
  20: 'Functional Training',
  24: 'Hiking',
  29: 'Mind & Body',
  35: 'Rowing',
  37: 'Running',
  44: 'Stair Climbing',
  46: 'Swimming',
  50: 'Strength Training',
  52: 'Walking',
  57: 'Yoga',
  59: 'Core Training',
  62: 'Flexibility',
  63: 'HIIT',
  64: 'Jump Rope',
  65: 'Kickboxing',
  66: 'Pilates',
  73: 'Mixed Cardio',
  77: 'Cardio Dance',
  79: 'Pickleball',
  80: 'Cooldown',
  3000: 'Other',
};

function workoutName(activityType: unknown): string {
  if (typeof activityType === 'number') return WORKOUT_NAMES[activityType] ?? 'Other';
  if (typeof activityType === 'string') return activityType;
  return 'Other';
}

// duration comes back as a Quantity ({ unit, quantity }) in seconds
function durationMinutes(duration: unknown): number {
  if (typeof duration === 'number') return Math.round(duration / 60);
  const q = (duration as { quantity?: number; unit?: string }) ?? {};
  if (typeof q.quantity !== 'number') return 0;
  if (q.unit === 'min') return Math.round(q.quantity);
  if (q.unit === 'hr') return Math.round(q.quantity * 60);
  return Math.round(q.quantity / 60); // seconds (default)
}

const IDS = {
  steps:      'HKQuantityTypeIdentifierStepCount',
  distance:   'HKQuantityTypeIdentifierDistanceWalkingRunning',
  calories:   'HKQuantityTypeIdentifierActiveEnergyBurned',
  exercise:   'HKQuantityTypeIdentifierAppleExerciseTime',
  heartRate:  'HKQuantityTypeIdentifierHeartRate',
  restingHR:  'HKQuantityTypeIdentifierRestingHeartRate',
  vo2max:     'HKQuantityTypeIdentifierVO2Max',
  flights:    'HKQuantityTypeIdentifierFlightsClimbed',
  sleep:      'HKCategoryTypeIdentifierSleepAnalysis',
};

export async function requestHealthPermissions(): Promise<HealthPermissionStatus> {
  if (IS_MOCK_MODE) return 'granted';
  const hk = getHK();
  if (!hk) return 'denied';
  try {
    const HKQuantityTypeIdentifier = hk.HKQuantityTypeIdentifier ?? {};
    const toRead = [
      HKQuantityTypeIdentifier.StepCount        ?? IDS.steps,
      HKQuantityTypeIdentifier.DistanceWalkingRunning ?? IDS.distance,
      HKQuantityTypeIdentifier.ActiveEnergyBurned ?? IDS.calories,
      HKQuantityTypeIdentifier.AppleExerciseTime  ?? IDS.exercise,
      HKQuantityTypeIdentifier.HeartRate          ?? IDS.heartRate,
      HKQuantityTypeIdentifier.RestingHeartRate   ?? IDS.restingHR,
      HKQuantityTypeIdentifier.VO2Max             ?? IDS.vo2max,
      HKQuantityTypeIdentifier.FlightsClimbed     ?? IDS.flights,
      IDS.sleep,
      'HKWorkoutTypeIdentifier',
    ];
    const HealthKit = hk.default ?? hk;
    await HealthKit.requestAuthorization({ toShare: [], toRead });
    return 'granted';
  } catch (e) {
    console.warn('[HK] auth error:', e);
    return 'denied';
  }
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function startOf(year: number) { return new Date(year, 0, 1); }
function endOf(year: number)   { return new Date(year, 11, 31, 23, 59, 59); }

// The library only reads date limits from filter.date
function dateFilter(from: Date, to: Date) {
  return { date: { startDate: from, endDate: to } };
}
function yearFilter(year: number) { return dateFilter(startOf(year), endOf(year)); }

// Daily cumulative sum (steps, distance, calories, exercise)
async function fetchDailySum(
  HKit: any,
  identifier: string,
  unit: string,
  year: number
): Promise<{ date: string; value: number }[]> {
  try {
    const results = await HKit.queryStatisticsCollectionForQuantity(
      identifier,
      ['cumulativeSum'],
      startOf(year),          // anchorDate
      { day: 1 },             // intervalComponents — 1 day buckets
      { filter: yearFilter(year), unit }
    );
    return (results ?? [])
      .filter((r: any) => r.sumQuantity?.quantity != null)
      .map((r: any) => ({
        date: localDateKey(new Date(r.startDate)),
        value: r.sumQuantity.quantity,
      }));
  } catch (e) {
    console.warn('[HK] fetchDailySum error for', identifier, e);
    return [];
  }
}

// Daily average (heart rate, resting HR)
async function fetchDailyAvg(
  HKit: any,
  identifier: string,
  unit: string,
  year: number
): Promise<{ date: string; value: number }[]> {
  try {
    const results = await HKit.queryStatisticsCollectionForQuantity(
      identifier,
      ['discreteAverage'],
      startOf(year),
      { day: 1 },
      { filter: yearFilter(year), unit }
    );
    return (results ?? [])
      .filter((r: any) => r.averageQuantity?.quantity != null)
      .map((r: any) => ({
        date: localDateKey(new Date(r.startDate)),
        value: r.averageQuantity.quantity,
      }));
  } catch (e) {
    console.warn('[HK] fetchDailyAvg error for', identifier, e);
    return [];
  }
}

// Latest single value (VO2 max)
async function fetchLatest(
  HKit: any,
  identifier: string,
  unit: string,
  year: number
): Promise<number | undefined> {
  try {
    const samples = await HKit.queryQuantitySamples(identifier, {
      filter: yearFilter(year), unit, limit: 1, ascending: false,
    });
    return samples?.[0]?.quantity;
  } catch {
    return undefined;
  }
}

// Peak (max) value over a range, e.g. highest heart rate
async function fetchMax(
  HKit: any,
  identifier: string,
  unit: string,
  year: number
): Promise<number | undefined> {
  try {
    const result = await HKit.queryStatisticsForQuantity(
      identifier,
      ['discreteMax'],
      { filter: yearFilter(year), unit }
    );
    return result?.maximumQuantity?.quantity;
  } catch {
    return undefined;
  }
}

function toSleepSample(s: any): RawSleepSample {
  return {
    value: s.value ?? 0,
    start: s.startDate instanceof Date ? s.startDate.toISOString() : s.startDate,
    end:   s.endDate   instanceof Date ? s.endDate.toISOString()   : s.endDate,
    source: s.sourceRevision?.source?.bundleIdentifier,
  };
}

// Sleep samples (category)
async function fetchSleep(HKit: any, year: number): Promise<RawSleepSample[]> {
  try {
    // Start the evening before so the night into Jan 1 is included
    const samples = await HKit.queryCategorySamples(IDS.sleep, {
      filter: dateFilter(new Date(year - 1, 11, 31, 12), endOf(year)), limit: -1,
    });
    return (samples ?? []).map(toSleepSample);
  } catch (e) {
    console.warn('[HK] sleep error:', e);
    return [];
  }
}

// Apple Watch workouts carry heart rate stats; other sources often don't
async function workoutAverageHeartRate(w: any): Promise<number | undefined> {
  try {
    const stats = await w.getStatistic?.(IDS.heartRate, 'count/min');
    return stats?.averageQuantity?.quantity;
  } catch {
    return undefined;
  }
}

async function toWorkoutSample(w: any, withHeartRate = true): Promise<WorkoutSample> {
  return {
    id:           w.uuid ?? String(Math.random()),
    type:         workoutName(w.workoutActivityType),
    activityType: 0,
    duration:     durationMinutes(w.duration),
    distance:     w.totalDistance?.quantity   ? parseFloat((w.totalDistance.quantity / 1000).toFixed(2)) : undefined,
    calories:     w.totalEnergyBurned?.quantity ? Math.round(w.totalEnergyBurned.quantity) : undefined,
    startDate:    w.startDate instanceof Date ? w.startDate.toISOString() : w.startDate,
    endDate:      w.endDate   instanceof Date ? w.endDate.toISOString()   : w.endDate,
    sourceName:   w.sourceRevision?.source?.name,
    averageHeartRate: withHeartRate ? await workoutAverageHeartRate(w) : undefined,
  };
}

// Workouts
async function fetchWorkouts(HKit: any, year: number): Promise<WorkoutSample[]> {
  try {
    const samples = await HKit.queryWorkoutSamples({
      filter: yearFilter(year), limit: 1000,
    });
    return await Promise.all((samples ?? []).map((w: any) => toWorkoutSample(w)));
  } catch (e) {
    console.warn('[HK] workouts error:', e);
    return [];
  }
}

// ─── Public API ───────────────────────────────────────────────────────────────

// iOS never says whether read access was denied: a denied app just gets no
// samples. So "no samples of anything, ever" is the only signal available.
// If the check itself fails, assume data exists rather than block the app.
export async function hasAnyHealthData(): Promise<boolean> {
  if (IS_MOCK_MODE) return true;
  const hk = getHK();
  if (!hk) return true;
  const HKit = hk.default ?? hk;
  try {
    const results = await Promise.all([
      HKit.queryQuantitySamples(IDS.steps, { unit: 'count', limit: 1 }),
      HKit.queryQuantitySamples(IDS.calories, { unit: 'kcal', limit: 1 }),
      HKit.queryQuantitySamples(IDS.heartRate, { unit: 'count/min', limit: 1 }),
      HKit.queryCategorySamples(IDS.sleep, { limit: 1 }),
      HKit.queryWorkoutSamples({ limit: 1 }),
    ]);
    return results.some(r => (r?.length ?? 0) > 0);
  } catch (e) {
    console.warn('[HK] data check error:', e);
    return true;
  }
}

export async function fetchYearlySummary(year: number): Promise<YearlySummary> {
  if (IS_MOCK_MODE) {
    await new Promise(r => setTimeout(r, 400));
    return SHOWCASE_MODE ? generateShowcaseYearlySummary(year) : generateMockYearlySummary(year);
  }
  const hk = getHK();
  if (!hk) return generateMockYearlySummary(year);
  const HKit = hk.default ?? hk;

  const [steps, distance, calories, exercise, heartRate, restingHR, sleep, workouts, vo2Max, flights, maxHeartRate] =
    await Promise.all([
      fetchDailySum(HKit, IDS.steps,    'count',     year),
      fetchDailySum(HKit, IDS.distance, 'm',         year),
      fetchDailySum(HKit, IDS.calories, 'kcal',      year),
      fetchDailySum(HKit, IDS.exercise, 'min',       year),
      fetchDailyAvg(HKit, IDS.heartRate, 'count/min', year),
      fetchDailyAvg(HKit, IDS.restingHR, 'count/min', year),
      fetchSleep(HKit, year),
      fetchWorkouts(HKit, year),
      fetchLatest(HKit, IDS.vo2max, 'ml/(kg*min)', year),
      fetchDailySum(HKit, IDS.flights, 'count', year),
      fetchMax(HKit, IDS.heartRate, 'count/min', year),
    ]);

  console.log('[HK] Fetched:', {
    steps: steps.length, distance: distance.length, calories: calories.length,
    exercise: exercise.length, heartRate: heartRate.length, restingHR: restingHR.length,
    sleep: sleep.length, workouts: workouts.length, vo2Max,
  });

  const distanceKm = distance.map(d => ({ ...d, value: d.value / 1000 }));

  return buildYearlySummaryFromRaw(year, {
    steps, distance: distanceKm, calories, heartRate, restingHR, sleep, workouts, vo2Max,
    exercise, flights, maxHeartRate,
  });
}

export async function fetchWorkoutsForYear(year: number): Promise<WorkoutSample[]> {
  if (IS_MOCK_MODE) { await new Promise(r => setTimeout(r, 300)); return generateMockWorkouts(year); }
  const hk = getHK();
  if (!hk) return generateMockWorkouts(year);
  return fetchWorkouts(hk.default ?? hk, year);
}

// ─── Daily data for a date range ─────────────────────────────────────────────

// Same day in, same numbers out, so every screen and every take agrees
function seededRandom(key: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  return () => {
    h = (h + 0x6D2B79F5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// One Apple Watch style night: 90 minute cycles, more deep early, more REM late
function mockNight(wakeDay: Date, rand: () => number): RawSleepSample[] {
  const start = new Date(wakeDay);
  start.setDate(start.getDate() - 1);
  start.setHours(22, 35 + Math.floor(rand() * 70), 0, 0);
  const hours = 6.3 + rand() * 2.1;
  const end = start.getTime() + hours * 3600000;
  const out: RawSleepSample[] = [];
  let t = start.getTime();
  const add = (value: number, minutes: number) => {
    const stop = Math.min(end, t + minutes * 60000);
    if (stop <= t) return;
    out.push({ value, start: new Date(t).toISOString(), end: new Date(stop).toISOString(), source: 'demo.watch' });
    t = stop;
  };
  for (let cycle = 0; t < end; cycle++) {
    add(3, 18 + rand() * 14);
    add(4, Math.max(4, 34 - cycle * 9 + rand() * 8));
    add(3, 16 + rand() * 12);
    add(5, 8 + cycle * 7 + rand() * 8);
    if (rand() < 0.6) add(2, 2 + rand() * 8);
  }
  return out;
}

function mockHourlySteps(startDate: Date, endDate: Date): { start: Date; value: number }[] {
  const out: { start: Date; value: number }[] = [];
  const t = new Date(startDate);
  while (t <= endDate) {
    const rand = seededRandom(t.toISOString());
    const h = t.getHours();
    const base = h < 7 ? 0 : h < 9 ? 1200 : h < 17 ? 450 : h < 20 ? 1100 : 150;
    out.push({ start: new Date(t), value: Math.round(base * (0.4 + rand() * 1.2)) });
    t.setHours(t.getHours() + 1);
  }
  return out;
}

function generateMockDailyData(startDate: Date, endDate: Date): DailyDataResult {
  const TYPES = ['Running', 'Walking', 'Cycling', 'HIIT', 'Strength Training', 'Yoga'];
  const result: DailyDataResult = {
    steps: [], distance: [], calories: [], exercise: [], heartRate: [], restingHR: [], sleep: [], workouts: [], flights: [],
  };
  const now = new Date();
  const cur = new Date(startDate);
  cur.setHours(0, 0, 0, 0);
  while (cur <= endDate && cur <= now) {
    const date = localDateKey(cur);
    const rand = seededRandom(date);
    const rnd = (min: number, max: number) => Math.floor(rand() * (max - min + 1)) + min;
    const isWeekend = cur.getDay() === 0 || cur.getDay() === 6;
    const wholeDay = isWeekend ? rnd(4000, 15000) : rnd(6000, 13000);
    // Today is still filling up, and has to match the hourly chart on Home
    const steps = date === localDateKey(now)
      ? mockHourlySteps(cur, now).reduce((sum, h) => sum + h.value, 0)
      : wholeDay;
    result.steps.push({ date, value: steps });
    result.distance.push({ date, value: steps * 0.00075 });
    result.calories.push({ date, value: rnd(260, 760) });
    result.exercise.push({ date, value: rnd(5, 55) });
    result.heartRate.push({ date, value: rnd(65, 90) });
    result.restingHR.push({ date, value: rnd(54, 64) });
    result.flights.push({ date, value: rnd(2, 18) });
    result.sleep.push(...mockNight(cur, rand));

    if (rand() < 0.4) {
      const type = TYPES[rnd(0, TYPES.length - 1)];
      const duration = rnd(20, 75);
      const start = new Date(cur);
      start.setHours(7, 30, 0, 0);
      result.workouts.push({
        id: `mock-${date}`,
        type,
        activityType: 0,
        duration,
        distance: ['Running', 'Walking', 'Cycling'].includes(type) ? parseFloat((duration * 0.15).toFixed(2)) : undefined,
        calories: rnd(150, 600),
        startDate: start.toISOString(),
        endDate: new Date(start.getTime() + duration * 60000).toISOString(),
        sourceName: 'Apple Watch',
        averageHeartRate: rnd(110, 165),
      });
    }
    cur.setDate(cur.getDate() + 1);
  }
  return result;
}

async function fetchDailySumRange(
  HKit: any,
  identifier: string,
  unit: string,
  startDate: Date,
  endDate: Date
): Promise<{ date: string; value: number }[]> {
  try {
    const results = await HKit.queryStatisticsCollectionForQuantity(
      identifier,
      ['cumulativeSum'],
      startDate,
      { day: 1 },
      { filter: dateFilter(startDate, endDate), unit }
    );
    return (results ?? [])
      .filter((r: any) => r.sumQuantity?.quantity != null)
      .map((r: any) => ({
        date: localDateKey(new Date(r.startDate)),
        value: r.sumQuantity.quantity,
      }));
  } catch (e) {
    console.warn('[HK] fetchDailySumRange error for', identifier, e);
    return [];
  }
}

async function fetchDailyAvgRange(
  HKit: any,
  identifier: string,
  unit: string,
  startDate: Date,
  endDate: Date
): Promise<{ date: string; value: number }[]> {
  try {
    const results = await HKit.queryStatisticsCollectionForQuantity(
      identifier,
      ['discreteAverage'],
      startDate,
      { day: 1 },
      { filter: dateFilter(startDate, endDate), unit }
    );
    return (results ?? [])
      .filter((r: any) => r.averageQuantity?.quantity != null)
      .map((r: any) => ({
        date: localDateKey(new Date(r.startDate)),
        value: r.averageQuantity.quantity,
      }));
  } catch (e) {
    console.warn('[HK] fetchDailyAvgRange error for', identifier, e);
    return [];
  }
}

async function fetchSleepRange(
  HKit: any,
  startDate: Date,
  endDate: Date
): Promise<RawSleepSample[]> {
  try {
    const samples = await HKit.queryCategorySamples(IDS.sleep, {
      filter: dateFilter(startDate, endDate), limit: -1,
    });
    return (samples ?? []).map(toSleepSample);
  } catch (e) {
    console.warn('[HK] fetchSleepRange error:', e);
    return [];
  }
}

async function fetchWorkoutsRange(
  HKit: any,
  startDate: Date,
  endDate: Date
): Promise<WorkoutSample[]> {
  try {
    const samples = await HKit.queryWorkoutSamples({
      filter: dateFilter(startDate, endDate), limit: 1000,
    });
    // One extra query per workout, and daily history never shows heart rate
    return await Promise.all((samples ?? []).map((w: any) => toWorkoutSample(w, false)));
  } catch (e) {
    console.warn('[HK] fetchWorkoutsRange error:', e);
    return [];
  }
}

export async function fetchDailyDataPoints(
  startDate: Date,
  endDate: Date
): Promise<DailyDataResult> {
  if (IS_MOCK_MODE) {
    await new Promise(r => setTimeout(r, 300));
    return generateMockDailyData(startDate, endDate);
  }

  const hk = getHK();
  if (!hk) return generateMockDailyData(startDate, endDate);
  const HKit = hk.default ?? hk;

  const [steps, distanceRaw, calories, exercise, heartRate, restingHRData, sleep, workouts, flights] =
    await Promise.all([
      fetchDailySumRange(HKit, IDS.steps, 'count', startDate, endDate),
      fetchDailySumRange(HKit, IDS.distance, 'm', startDate, endDate),
      fetchDailySumRange(HKit, IDS.calories, 'kcal', startDate, endDate),
      fetchDailySumRange(HKit, IDS.exercise, 'min', startDate, endDate),
      fetchDailyAvgRange(HKit, IDS.heartRate, 'count/min', startDate, endDate),
      fetchDailyAvgRange(HKit, IDS.restingHR, 'count/min', startDate, endDate),
      fetchSleepRange(HKit, startDate, endDate),
      fetchWorkoutsRange(HKit, startDate, endDate),
      fetchDailySumRange(HKit, IDS.flights, 'count', startDate, endDate),
    ]);

  const distance = distanceRaw.map(d => ({ ...d, value: d.value / 1000 }));

  return { steps, distance, calories, exercise, heartRate, restingHR: restingHRData, sleep, workouts, flights };
}

// First day with steps or sleep, so "All" knows how far back to load
export async function fetchFirstDataDate(): Promise<Date | null> {
  if (IS_MOCK_MODE) return new Date(new Date().getFullYear() - 2, 2, 1);
  const hk = getHK();
  if (!hk) return null;
  const HKit = hk.default ?? hk;
  try {
    const [steps, sleep] = await Promise.all([
      HKit.queryQuantitySamples(IDS.steps, { unit: 'count', limit: 1, ascending: true }),
      HKit.queryCategorySamples(IDS.sleep, { limit: 1, ascending: true }),
    ]);
    const times = [steps?.[0], sleep?.[0]].filter(Boolean).map((x: any) => new Date(x.startDate).getTime());
    return times.length > 0 ? new Date(Math.min(...times)) : null;
  } catch (e) {
    console.warn('[HK] first date error:', e);
    return null;
  }
}

// Steps per hour, oldest first
export async function fetchHourlySteps(startDate: Date, endDate: Date): Promise<{ start: Date; value: number }[]> {
  if (IS_MOCK_MODE) {
    return mockHourlySteps(startDate, endDate);
  }
  const hk = getHK();
  if (!hk) return [];
  const HKit = hk.default ?? hk;
  try {
    const results = await HKit.queryStatisticsCollectionForQuantity(
      IDS.steps, ['cumulativeSum'], startDate, { hour: 1 },
      { filter: dateFilter(startDate, endDate), unit: 'count' }
    );
    return (results ?? [])
      .filter((r: any) => r.sumQuantity?.quantity != null)
      .map((r: any) => ({ start: new Date(r.startDate), value: r.sumQuantity.quantity }));
  } catch (e) {
    console.warn('[HK] hourly steps error:', e);
    return [];
  }
}

// Health data is encrypted while the phone is locked, and queries then look empty
export function canReadHealthData(): boolean {
  if (IS_MOCK_MODE) return true;
  const hk = getHK();
  const HKit = hk?.default ?? hk;
  try { return HKit?.isProtectedDataAvailable?.() ?? true; } catch { return true; }
}
