import { localDateKey } from './localDate';

export interface RawSleepSample {
  value: number;
  start: string;
  end: string;
  source?: string;
}

export type SleepStage = 'awake' | 'rem' | 'core' | 'deep' | 'asleep';

export interface SleepSegment {
  stage: SleepStage;
  start: string;
  end: string;
}

// Everything except napHours describes the main sleep, so an afternoon nap
// never changes the bedtime, wake time or score of the night before it.
export interface SleepNight {
  hours: number;
  napHours: number;
  deepRemHours?: number;
  bedtimeMinutes?: number; // first asleep sample, minutes from local midnight; evening times are negative (10:50pm = -70)
  wakeMinutes?: number;    // last asleep sample end, minutes from local midnight
  awakeMinutes?: number;   // undefined when the device doesn't record wake-ups
  wokeAt: string;
  segments: SleepSegment[];
}

function clockMinutes(d: Date, eveningNegative: boolean): number {
  const m = d.getHours() * 60 + d.getMinutes();
  return eveningNegative && m >= 12 * 60 ? m - 24 * 60 : m;
}

// HKCategoryValueSleepAnalysis: 1 = asleepUnspecified, 3 = asleepCore,
// 4 = asleepDeep, 5 = asleepREM
const ASLEEP_UNSPECIFIED = 1;
const AWAKE = 2;
const ASLEEP_VALUES = [ASLEEP_UNSPECIFIED, 3, 4, 5];
const DEEP_REM_VALUES = [4, 5];
const STAGE_NAMES: Record<number, SleepStage> = { 1: 'asleep', 2: 'awake', 3: 'core', 4: 'deep', 5: 'rem' };

// Asleep samples further apart than this are separate sleeps
const SESSION_GAP_MS = 3 * 3600000;

// Sleep starting at 6pm or later belongs to the next day, so one night stays
// on a single date: the morning you woke up.
const NIGHT_CUTOFF_HOURS = 6;

export function sleepNightKey(start: Date): string {
  return localDateKey(new Date(start.getTime() + NIGHT_CUTOFF_HOURS * 3600000));
}

// Total hours covered, counting overlapping samples once.
function coveredHours(samples: RawSleepSample[]): number {
  const intervals = samples
    .map(s => [new Date(s.start).getTime(), new Date(s.end).getTime()])
    .sort((a, b) => a[0] - b[0]);
  let total = 0;
  let curStart = 0;
  let curEnd = 0;
  intervals.forEach(([start, end]) => {
    if (start > curEnd) {
      total += curEnd - curStart;
      curStart = start;
      curEnd = end;
    } else if (end > curEnd) {
      curEnd = end;
    }
  });
  total += curEnd - curStart;
  return total / 3600000;
}

const startMs = (x: RawSleepSample) => new Date(x.start).getTime();
const endMs = (x: RawSleepSample) => new Date(x.end).getTime();

function splitSessions(asleep: RawSleepSample[]): RawSleepSample[][] {
  const sorted = [...asleep].sort((a, b) => startMs(a) - startMs(b));
  const sessions: RawSleepSample[][] = [];
  let lastEnd = -Infinity;
  sorted.forEach(sample => {
    if (sessions.length === 0 || startMs(sample) - lastEnd > SESSION_GAP_MS) sessions.push([]);
    sessions[sessions.length - 1].push(sample);
    lastEnd = Math.max(lastEnd, endMs(sample));
  });
  return sessions;
}

function buildNight(samples: RawSleepSample[]): SleepNight {
  const asleep = samples.filter(x => ASLEEP_VALUES.includes(x.value));
  const sessions = splitSessions(asleep).map(session => ({ session, hours: coveredHours(session) }));
  const main = sessions.reduce((best, x) => (x.hours > best.hours ? x : best));
  const start = Math.min(...main.session.map(startMs));
  const end = Math.max(...main.session.map(endMs));

  const awake = samples.filter(x => x.value === AWAKE && startMs(x) >= start && endMs(x) <= end);
  const recordsAwake = awake.length > 0 || main.session.some(x => x.value !== ASLEEP_UNSPECIFIED);
  const deepRem = main.session.filter(x => DEEP_REM_VALUES.includes(x.value));

  return {
    hours: main.hours,
    napHours: sessions.reduce((sum, x) => sum + x.hours, 0) - main.hours,
    deepRemHours: deepRem.length > 0 ? coveredHours(deepRem) : undefined,
    bedtimeMinutes: clockMinutes(new Date(start), true),
    wakeMinutes: clockMinutes(new Date(end), false),
    awakeMinutes: recordsAwake ? Math.round(coveredHours(awake) * 60) : undefined,
    wokeAt: new Date(end).toISOString(),
    segments: [...main.session, ...awake]
      .sort((a, b) => startMs(a) - startMs(b))
      .map(x => ({ stage: STAGE_NAMES[x.value], start: x.start, end: x.end })),
  };
}

/**
 * One SleepNight per date. A Watch and an Oura ring both record the same
 * night, so adding them together would double it. Each night uses a single
 * source: the one with sleep stages if any, then the one with the most sleep.
 */
export function buildSleepNights(samples: RawSleepSample[]): Map<string, SleepNight> {
  const grouped = new Map<string, Map<string, RawSleepSample[]>>();
  samples
    .filter(x => x.value === AWAKE || ASLEEP_VALUES.includes(x.value))
    .forEach(x => {
      const night = sleepNightKey(new Date(x.start));
      const source = x.source ?? 'unknown';
      if (!grouped.has(night)) grouped.set(night, new Map());
      const bySource = grouped.get(night)!;
      if (!bySource.has(source)) bySource.set(source, []);
      bySource.get(source)!.push(x);
    });

  const nights = new Map<string, SleepNight>();
  grouped.forEach((bySource, night) => {
    let best: SleepNight | undefined;
    let bestHasStages = false;
    bySource.forEach(sourceSamples => {
      const asleep = sourceSamples.filter(x => ASLEEP_VALUES.includes(x.value));
      if (asleep.length === 0) return;
      const hasStages = asleep.some(x => x.value !== ASLEEP_UNSPECIFIED);
      const candidate = buildNight(sourceSamples);
      if (
        !best ||
        (hasStages && !bestHasStages) ||
        (hasStages === bestHasStages && candidate.hours > best.hours)
      ) {
        best = candidate;
        bestHasStages = hasStages;
      }
    });
    if (best) nights.set(night, best);
  });
  return nights;
}
