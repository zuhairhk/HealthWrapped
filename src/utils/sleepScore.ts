import { DailyDataPoint } from '../types/health';

/**
 * Tempo's Sleep Score (0-100). Apple publishes how its own score is weighted
 * (duration 50, bedtime 30, interruptions 20) but offers no way to read it, so
 * this uses the same weights with our own thresholds. The two land close, not equal.
 */
export const SCORE_WEIGHTS = { duration: 50, bedtime: 30, interruptions: 20 };

export const SLEEP_GOAL_HOURS = 8;
export const HIGH_SCORE = 81;
export const OK_SCORE = 61;

const BEDTIME_NIGHTS = 13;
const MIN_BEDTIME_NIGHTS = 5;
const BEDTIME_FREE_MIN = 15;
const BEDTIME_ZERO_MIN = 150;
const AWAKE_FREE_MIN = 11;
const AWAKE_MIN_PER_POINT = 4;

export interface ScoreParts {
  duration: number;
  bedtime: number | null;       // null = not enough nights to judge
  interruptions: number | null; // null = device doesn't record wake-ups
}

export function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

// Shortest way round the clock, so 11:55 PM and 12:05 AM are 10 minutes apart
export function clockDistance(a: number, b: number): number {
  const diff = Math.abs(a - b) % 1440;
  return Math.min(diff, 1440 - diff);
}

export function scoreParts(
  night: { hours: number; bedtimeMinutes?: number; awakeMinutes?: number },
  usualBedtime: number | null
): ScoreParts {
  const duration = Math.min(night.hours / SLEEP_GOAL_HOURS, 1) * SCORE_WEIGHTS.duration;

  let bedtime: number | null = null;
  if (night.bedtimeMinutes != null && usualBedtime != null) {
    const off = clockDistance(night.bedtimeMinutes, usualBedtime);
    const lost = (off - BEDTIME_FREE_MIN) / (BEDTIME_ZERO_MIN - BEDTIME_FREE_MIN);
    bedtime = (1 - Math.min(1, Math.max(0, lost))) * SCORE_WEIGHTS.bedtime;
  }

  let interruptions: number | null = null;
  if (night.awakeMinutes != null) {
    const lost = Math.max(0, night.awakeMinutes - AWAKE_FREE_MIN) / AWAKE_MIN_PER_POINT;
    interruptions = Math.max(0, SCORE_WEIGHTS.interruptions - lost);
  }

  return { duration, bedtime, interruptions };
}

// Parts we can't measure are left out and the rest scaled up, never counted as zero.
// Rounds each part first, so the total always matches the parts shown beside it.
export function totalScore(parts: ScoreParts): number {
  let earned = Math.round(parts.duration);
  let available = SCORE_WEIGHTS.duration;
  if (parts.bedtime != null) { earned += Math.round(parts.bedtime); available += SCORE_WEIGHTS.bedtime; }
  if (parts.interruptions != null) { earned += Math.round(parts.interruptions); available += SCORE_WEIGHTS.interruptions; }
  return Math.round((earned / available) * 100);
}

export function hasSleep(p: DailyDataPoint): boolean {
  return (p.sleepHours ?? 0) > 0;
}

// Median bedtime of the nights before `date`, or null with too few to judge
export function usualBedtime(points: DailyDataPoint[], date: string): number | null {
  const recent = points
    .filter(p => p.date < date && hasSleep(p) && p.bedtimeMinutes != null)
    .slice(-BEDTIME_NIGHTS);
  return recent.length >= MIN_BEDTIME_NIGHTS ? median(recent.map(p => p.bedtimeMinutes!)) : null;
}

export function partsForDay(points: DailyDataPoint[], date: string): ScoreParts | null {
  const p = points.find(x => x.date === date);
  if (!p || !hasSleep(p)) return null;
  return scoreParts(
    { hours: p.sleepHours!, bedtimeMinutes: p.bedtimeMinutes, awakeMinutes: p.awakeMinutes },
    usualBedtime(points, date)
  );
}

// Points must be sorted by date. One pass, because history can span years.
export function withSleepScores(points: DailyDataPoint[]): DailyDataPoint[] {
  const bedtimes: number[] = [];
  return points.map(p => {
    if (!hasSleep(p)) return p.sleepScore == null ? p : { ...p, sleepScore: undefined };
    const usual = bedtimes.length >= MIN_BEDTIME_NIGHTS ? median(bedtimes) : null;
    const parts = scoreParts(
      { hours: p.sleepHours!, bedtimeMinutes: p.bedtimeMinutes, awakeMinutes: p.awakeMinutes },
      usual
    );
    if (p.bedtimeMinutes != null) {
      bedtimes.push(p.bedtimeMinutes);
      if (bedtimes.length > BEDTIME_NIGHTS) bedtimes.shift();
    }
    return { ...p, sleepScore: totalScore(parts) };
  });
}

export function scoreLabel(score: number): string {
  if (score >= 96) return 'Very high';
  if (score >= HIGH_SCORE) return 'High';
  if (score >= OK_SCORE) return 'OK';
  if (score >= 41) return 'Low';
  return 'Very low';
}
