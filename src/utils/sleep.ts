import { localDateKey } from './localDate';

export interface RawSleepSample {
  value: number;
  start: string;
  end: string;
  source?: string;
}

export interface SleepNight {
  hours: number;
  deepRemHours?: number;
  bedtimeMinutes?: number; // first asleep sample, minutes from local midnight; evening times are negative (10:50pm = -70)
  wakeMinutes?: number;    // last asleep sample end, minutes from local midnight
}

function clockMinutes(d: Date, eveningNegative: boolean): number {
  const m = d.getHours() * 60 + d.getMinutes();
  return eveningNegative && m >= 12 * 60 ? m - 24 * 60 : m;
}

// HKCategoryValueSleepAnalysis: 1 = asleepUnspecified, 3 = asleepCore,
// 4 = asleepDeep, 5 = asleepREM
const ASLEEP_UNSPECIFIED = 1;
const ASLEEP_VALUES = [ASLEEP_UNSPECIFIED, 3, 4, 5];
const DEEP_REM_VALUES = [4, 5];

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

/**
 * One SleepNight per date. A Watch and an Oura ring both record the same
 * night, so adding them together would double it. Each night uses a single
 * source: the one with sleep stages if any, then the one with the most sleep.
 */
export function buildSleepNights(samples: RawSleepSample[]): Map<string, SleepNight> {
  const grouped = new Map<string, Map<string, RawSleepSample[]>>();
  samples
    .filter(s => ASLEEP_VALUES.includes(s.value))
    .forEach(s => {
      const night = sleepNightKey(new Date(s.start));
      const source = s.source ?? 'unknown';
      if (!grouped.has(night)) grouped.set(night, new Map());
      const bySource = grouped.get(night)!;
      if (!bySource.has(source)) bySource.set(source, []);
      bySource.get(source)!.push(s);
    });

  const nights = new Map<string, SleepNight>();
  grouped.forEach((bySource, night) => {
    let best: SleepNight | undefined;
    let bestHasStages = false;
    bySource.forEach(sourceSamples => {
      const deepRem = sourceSamples.filter(s => DEEP_REM_VALUES.includes(s.value));
      const hasStages = sourceSamples.some(s => s.value !== ASLEEP_UNSPECIFIED);
      const hours = coveredHours(sourceSamples);
      if (
        !best ||
        (hasStages && !bestHasStages) ||
        (hasStages === bestHasStages && hours > best.hours)
      ) {
        const starts = sourceSamples.map(x => new Date(x.start).getTime());
        const ends = sourceSamples.map(x => new Date(x.end).getTime());
        best = {
          hours,
          deepRemHours: deepRem.length > 0 ? coveredHours(deepRem) : undefined,
          bedtimeMinutes: clockMinutes(new Date(Math.min(...starts)), true),
          wakeMinutes: clockMinutes(new Date(Math.max(...ends)), false),
        };
        bestHasStages = hasStages;
      }
    });
    if (best) nights.set(night, best);
  });
  return nights;
}
