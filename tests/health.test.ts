import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defaultWrappedYear, getDateRangeForPeriod, getPreviousDateRange } from '../src/utils/dateRanges';
import { localDateKey, parseLocalDate } from '../src/utils/localDate';
import { buildDailyPoints, filterToRange } from '../src/utils/periodSummary';
import { buildSleepNights, RawSleepSample, sleepNightKey } from '../src/utils/sleep';
import { buildYearlySummaryFromRaw, formatClockMinutes, isYearlySummaryFresh } from '../src/utils/summaryCalculations';
import { dedupeWorkouts } from '../src/utils/workouts';
import { WorkoutSample } from '../src/types/health';

const ASLEEP = 1, CORE = 3, DEEP = 4, REM = 5, AWAKE = 2, IN_BED = 0;

function nap(start: Date, hours: number, value = ASLEEP, source?: string): RawSleepSample {
  return {
    value,
    start: start.toISOString(),
    end: new Date(start.getTime() + hours * 3600000).toISOString(),
    source,
  };
}

function workout(start: Date, duration: number, type = 'Running'): WorkoutSample {
  return {
    id: `${type}-${start.getTime()}`,
    type,
    activityType: 0,
    duration,
    startDate: start.toISOString(),
    endDate: new Date(start.getTime() + duration * 60000).toISOString(),
  };
}

function emptyRaw() {
  return { steps: [], distance: [], calories: [], heartRate: [], restingHR: [], sleep: [], workouts: [] };
}

test('date keys stay on the local day', () => {
  assert.equal(localDateKey(new Date(2026, 2, 16, 0, 0, 0)), '2026-03-16');
  assert.equal(localDateKey(new Date(2026, 2, 16, 23, 59, 59)), '2026-03-16');
  assert.equal(parseLocalDate('2026-03-15').getDate(), 15);
  assert.equal(parseLocalDate('2026-03-01').getMonth(), 2);
});

test('one night stays on the date you woke up', () => {
  const key = '2026-03-17';
  assert.equal(sleepNightKey(new Date(2026, 2, 16, 21, 0)), key);
  assert.equal(sleepNightKey(new Date(2026, 2, 16, 23, 30)), key);
  assert.equal(sleepNightKey(new Date(2026, 2, 17, 1, 0)), key);
  assert.equal(sleepNightKey(new Date(2026, 2, 17, 4, 0)), key);
});

test('an afternoon nap stays on its own day', () => {
  assert.equal(sleepNightKey(new Date(2026, 2, 17, 14, 0)), '2026-03-17');
});

test('a night split across midnight adds up on one date', () => {
  const nights = buildSleepNights([
    nap(new Date(2026, 2, 16, 23, 0), 1, CORE),
    nap(new Date(2026, 2, 17, 0, 0), 2, DEEP),
    nap(new Date(2026, 2, 17, 2, 0), 5, CORE),
  ]);
  assert.equal(nights.size, 1);
  assert.equal(nights.get('2026-03-17')?.hours, 8);
  assert.equal(nights.get('2026-03-17')?.deepRemHours, 2);
});

test('two devices recording one night are not added together', () => {
  const start = new Date(2026, 2, 16, 23, 0);
  const nights = buildSleepNights([
    nap(start, 7, CORE, 'com.apple.watch'),
    nap(start, 7.5, ASLEEP, 'com.ouraring'),
  ]);
  assert.equal(nights.get('2026-03-17')?.hours, 7);
});

test('the source with sleep stages wins, then the longest', () => {
  const start = new Date(2026, 2, 16, 23, 0);
  const staged = buildSleepNights([
    nap(start, 8, ASLEEP, 'a'),
    nap(start, 6, REM, 'b'),
  ]);
  assert.equal(staged.get('2026-03-17')?.hours, 6);
  const longest = buildSleepNights([nap(start, 6, ASLEEP, 'a'), nap(start, 8, ASLEEP, 'b')]);
  assert.equal(longest.get('2026-03-17')?.hours, 8);
});

test('overlapping samples from one source count once', () => {
  const nights = buildSleepNights([
    nap(new Date(2026, 2, 16, 23, 0), 4, CORE, 'a'),
    nap(new Date(2026, 2, 17, 1, 0), 4, CORE, 'a'),
  ]);
  assert.equal(nights.get('2026-03-17')?.hours, 6);
});

test('awake and in-bed samples do not count as sleep', () => {
  const nights = buildSleepNights([
    nap(new Date(2026, 2, 16, 23, 0), 8, IN_BED),
    nap(new Date(2026, 2, 17, 1, 0), 1, AWAKE),
  ]);
  assert.equal(nights.size, 0);
});

test('daily points take sleep from the night', () => {
  const points = buildDailyPoints([], [], [], [], [], [], [
    nap(new Date(2026, 2, 16, 23, 0), 8, DEEP, 'a'),
  ]);
  assert.equal(points.length, 1);
  assert.equal(points[0].date, '2026-03-17');
  assert.equal(points[0].sleepHours, 8);
});

test('range filter uses local days', () => {
  const points = buildDailyPoints([{ date: '2026-03-16', value: 100 }], [], [], [], [], [], []);
  const hit = filterToRange(points, new Date(2026, 2, 16, 0, 0), new Date(2026, 2, 16, 23, 59, 59));
  const miss = filterToRange(points, new Date(2026, 2, 17, 0, 0), new Date(2026, 2, 17, 23, 59, 59));
  assert.equal(hit.length, 1);
  assert.equal(miss.length, 0);
});

test('the first of the month counts in that month', () => {
  const summary = buildYearlySummaryFromRaw(2026, {
    ...emptyRaw(),
    steps: [{ date: '2026-03-01', value: 5000 }, { date: '2026-01-01', value: 3000 }],
  });
  assert.equal(summary.monthlyData[2].totalSteps, 5000);
  assert.equal(summary.monthlyData[1].totalSteps, 0);
  assert.equal(summary.monthlyData[0].totalSteps, 3000);
  assert.equal(summary.monthlyData[11].totalSteps, 0);
});

test('monthly step average ignores days with no data yet', () => {
  const summary = buildYearlySummaryFromRaw(2026, {
    ...emptyRaw(),
    steps: [{ date: '2026-11-01', value: 8000 }, { date: '2026-11-02', value: 10000 }],
  });
  assert.equal(summary.monthlyData[10].avgDailySteps, 9000);
});

test('year summary counts a duplicated workout once', () => {
  const start = new Date(2026, 2, 16, 7, 0);
  const summary = buildYearlySummaryFromRaw(2026, {
    ...emptyRaw(),
    workouts: [workout(start, 40, 'Other'), workout(new Date(start.getTime() + 60000), 41, 'Running')],
  });
  assert.equal(summary.totalWorkouts, 1);
  assert.equal(summary.workoutTypeBreakdown[0].type, 'Running');
});

test('dedupe keeps separate workouts', () => {
  const kept = dedupeWorkouts([
    workout(new Date(2026, 2, 16, 7, 0), 40),
    workout(new Date(2026, 2, 16, 18, 0), 40),
  ]);
  assert.equal(kept.length, 2);
});

for (const [period, days] of [['week', 7], ['month', 30]] as const) {
  test(`previous ${period} is the same length, right before it`, () => {
    const range = getDateRangeForPeriod(period);
    const prev = getPreviousDateRange(period, range);
    const span = Math.round((prev.end.getTime() - prev.start.getTime()) / 86400000);
    assert.equal(span, days);
    const dayBefore = new Date(range.start);
    dayBefore.setDate(dayBefore.getDate() - 1);
    assert.equal(localDateKey(prev.end), localDateKey(dayBefore));
  });
}

test('going back a period lands right before the one after it, across clock changes', t => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date(2026, 11, 27, 12, 0) });
  for (const [period, days] of [['week', 7], ['month', 30]] as const) {
    for (let back = 1; back <= 60; back++) {
      const range = getDateRangeForPeriod(period, back);
      const after = getDateRangeForPeriod(period, back - 1);
      assert.equal(localDateKey(range.end), localDateKey(new Date(after.start.getTime() - 1)));
      assert.equal(Math.round((range.end.getTime() - range.start.getTime()) / 86400000), days);
    }
  }
  assert.equal(getDateRangeForPeriod('week').label, 'Last 7 days');
  assert.equal(getDateRangeForPeriod('week', 1).label, 'Dec 14 \u2013 Dec 20');
  assert.equal(getDateRangeForPeriod('year', 1).label, '2025');
});

test('a year in progress compares with the same part of last year', t => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date(2026, 10, 1, 12, 0) });
  const prev = getPreviousDateRange('year', getDateRangeForPeriod('year'));
  assert.equal(localDateKey(prev.start), '2025-01-01');
  assert.equal(localDateKey(prev.end), '2025-11-01');
});

test('a finished year compares with all of the year before', t => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date(2026, 10, 1, 12, 0) });
  const prev = getPreviousDateRange('year', getDateRangeForPeriod('year', 1));
  assert.equal(localDateKey(prev.start), '2024-01-01');
  assert.equal(localDateKey(prev.end), '2024-12-31');
});

test('Wrapped shows last year in January only', () => {
  assert.equal(defaultWrappedYear(new Date(2027, 0, 1)), 2026);
  assert.equal(defaultWrappedYear(new Date(2027, 0, 31)), 2026);
  assert.equal(defaultWrappedYear(new Date(2027, 1, 1)), 2027);
  assert.equal(defaultWrappedYear(new Date(2026, 11, 31)), 2026);
});

test('the current year summary expires after 15 minutes', () => {
  const cachedAt = new Date(2026, 10, 1, 9, 0).getTime();
  assert.equal(isYearlySummaryFresh(2026, cachedAt, cachedAt + 14 * 60000), true);
  assert.equal(isYearlySummaryFresh(2026, cachedAt, cachedAt + 16 * 60000), false);
});

test('a summary saved after its year ended never expires', () => {
  const cachedAt = new Date(2027, 2, 1).getTime();
  assert.equal(isYearlySummaryFresh(2026, cachedAt, cachedAt + 365 * 86400000), true);
});

test('a summary saved on Dec 31 still expires', () => {
  const cachedAt = new Date(2026, 11, 31, 20, 0).getTime();
  assert.equal(isYearlySummaryFresh(2026, cachedAt, new Date(2027, 0, 15).getTime()), false);
});

test('average bed and wake times straddle midnight correctly', () => {
  const raw = {
    steps: [], distance: [], calories: [], heartRate: [], restingHR: [], workouts: [],
    sleep: [
      nap(new Date(2026, 2, 1, 22, 30), 7),  // 10:30 PM -> 5:30 AM
      nap(new Date(2026, 2, 2, 23, 10), 6),  // 11:10 PM -> 5:10 AM
      nap(new Date(2026, 2, 4, 0, 20), 5.5), // 12:20 AM -> 5:50 AM
    ],
  };
  const summary = buildYearlySummaryFromRaw(2026, raw as any);
  assert.equal(summary.avgBedtimeMinutes, Math.round((-90 + -50 + 20) / 3));
  assert.equal(summary.avgWakeMinutes, Math.round((330 + 310 + 350) / 3));
  assert.equal(formatClockMinutes(-70), '10:50 PM');
  assert.equal(formatClockMinutes(325), '5:25 AM');
  assert.equal(formatClockMinutes(0), '12:00 AM');
});
