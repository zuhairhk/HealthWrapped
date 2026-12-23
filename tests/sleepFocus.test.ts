import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DailyDataPoint } from '../src/types/health';
import { buildHeatmap, visitStreak } from '../src/utils/activity';
import { adviceFor } from '../src/utils/advice';
import { LESSONS, lessonOfTheDay, yourNights } from '../src/utils/lessons';
import { HabitLog, answeredNights, habitLinks } from '../src/utils/habits';
import { smoothPath, splitRuns } from '../src/utils/linePath';
import { addDays, parseLocalDate } from '../src/utils/localDate';
import { buildDailyPoints } from '../src/utils/periodSummary';
import { recoveryFor, sleepDebt } from '../src/utils/recovery';
import { isNightFinished, planReminders, usualTimes } from '../src/utils/reminders';
import { buildSleepNights, RawSleepSample } from '../src/utils/sleep';
import { clockDistance, scoreParts, totalScore, usualBedtime, withSleepScores } from '../src/utils/sleepScore';
import { buildTodaySteps } from '../src/utils/todaySteps';
import { buildTrend, SLEEP_HOURS_METRIC, TREND_METRICS } from '../src/utils/trends';

const CORE = 3, AWAKE = 2, ASLEEP = 1;
const metric = (key: string) => TREND_METRICS.find(m => m.key === key)!;

function sample(start: Date, hours: number, value = CORE): RawSleepSample {
  return { value, start: start.toISOString(), end: new Date(start.getTime() + hours * 3600000).toISOString(), source: 'a' };
}

function day(date: string, extra: Partial<DailyDataPoint> = {}): DailyDataPoint {
  return { date, steps: 0, distanceKm: 0, activeCalories: 0, exerciseMinutes: 0, ...extra };
}

// n nights ending on `end`
function nights(end: string, n: number, extra: Partial<DailyDataPoint> = {}): DailyDataPoint[] {
  return Array.from({ length: n }, (_, i) =>
    day(addDays(end, i - n + 1), { sleepHours: 8, bedtimeMinutes: -60, wakeMinutes: 420, awakeMinutes: 5, ...extra }));
}

test('a nap does not change the bedtime, wake time or hours of the night', () => {
  const night = buildSleepNights([
    sample(new Date(2026, 2, 16, 23, 0), 7),
    sample(new Date(2026, 2, 17, 14, 0), 1),
  ]).get('2026-03-17')!;
  assert.equal(night.hours, 7);
  assert.equal(night.napHours, 1);
  assert.equal(night.bedtimeMinutes, -60);
  assert.equal(night.wakeMinutes, 6 * 60);
});

test('waking for an hour and going back to sleep is one night', () => {
  const night = buildSleepNights([
    sample(new Date(2026, 2, 16, 23, 0), 6),
    sample(new Date(2026, 2, 17, 6, 0), 1.5),
  ]).get('2026-03-17')!;
  assert.equal(night.hours, 7.5);
  assert.equal(night.napHours, 0);
});

test('awake time counts only inside the night, and is unknown without stages', () => {
  const staged = buildSleepNights([
    sample(new Date(2026, 2, 16, 23, 0), 4),
    sample(new Date(2026, 2, 17, 3, 0), 0.5, AWAKE),
    sample(new Date(2026, 2, 17, 3, 30), 3),
    sample(new Date(2026, 2, 17, 6, 30), 1, AWAKE),
  ]).get('2026-03-17')!;
  assert.equal(staged.awakeMinutes, 30);
  const plain = buildSleepNights([sample(new Date(2026, 2, 16, 23, 0), 7, ASLEEP)]).get('2026-03-17')!;
  assert.equal(plain.awakeMinutes, undefined);
});

test('a lone nap is not scored as a night', () => {
  const [p] = buildDailyPoints([], [], [], [], [], [], [sample(new Date(2026, 2, 17, 14, 0), 1)]);
  assert.equal(p.sleepHours, undefined);
  assert.equal(p.sleepScore, undefined);
  assert.equal(p.napHours, 1);
});

test('a full, on-time, unbroken night scores 100', () => {
  assert.equal(totalScore(scoreParts({ hours: 8, bedtimeMinutes: -60, awakeMinutes: 5 }, -60)), 100);
  assert.equal(totalScore(scoreParts({ hours: 9.5, bedtimeMinutes: -60, awakeMinutes: 5 }, -60)), 100);
});

test('each part loses its own points', () => {
  assert.equal(totalScore(scoreParts({ hours: 4, bedtimeMinutes: -60, awakeMinutes: 5 }, -60)), 75);
  assert.equal(totalScore(scoreParts({ hours: 8, bedtimeMinutes: 90, awakeMinutes: 5 }, -60)), 70);
  assert.equal(totalScore(scoreParts({ hours: 8, bedtimeMinutes: -60, awakeMinutes: 200 }, -60)), 80);
});

test('missing parts are left out, not counted as zero', () => {
  assert.equal(totalScore(scoreParts({ hours: 8 }, null)), 100);
  assert.equal(totalScore(scoreParts({ hours: 4, awakeMinutes: 0 }, null)), Math.round((45 / 70) * 100));
});

test('bedtimes compare the short way round the clock', () => {
  assert.equal(clockDistance(-5, 5), 10);
  assert.equal(clockDistance(-700, 700), 40);
});

test('usual bedtime needs five earlier nights and ignores the night itself', () => {
  assert.equal(usualBedtime(nights('2026-03-17', 5), '2026-03-17'), null);
  const points = nights('2026-03-17', 6);
  points[5].bedtimeMinutes = 200;
  assert.equal(usualBedtime(points, '2026-03-17'), -60);
});

test('one-pass scoring matches scoring a single day', () => {
  const points = nights('2026-03-31', 30).map((p, i) => ({ ...p, bedtimeMinutes: -60 + (i % 7) * 20 }));
  const scored = withSleepScores(points);
  points.forEach((p, i) => {
    const expected = totalScore(scoreParts({ hours: 8, bedtimeMinutes: p.bedtimeMinutes, awakeMinutes: 5 }, usualBedtime(points, p.date)));
    assert.equal(scored[i].sleepScore, expected);
  });
});

test('sleep debt adds up, is paid back, and needs four nights', () => {
  assert.equal(sleepDebt(nights('2026-03-17', 7, { sleepHours: 7 }), '2026-03-17'), 7);
  assert.equal(sleepDebt(nights('2026-03-17', 7, { sleepHours: 7, napHours: 1 }), '2026-03-17'), 0);
  assert.equal(sleepDebt(nights('2026-03-17', 7, { sleepHours: 9 }), '2026-03-17'), 0);
  assert.equal(sleepDebt(nights('2026-03-17', 3, { sleepHours: 5 }), '2026-03-17'), null);
});

test('recovery follows the score and the debt', () => {
  const at = (sleepHours: number, sleepScore: number) =>
    recoveryFor(nights('2026-03-17', 7, { sleepHours, sleepScore }), '2026-03-17')?.level;
  assert.equal(at(8, 90), 'recovered');
  assert.equal(at(8, 70), 'steady');
  assert.equal(at(8, 50), 'easy');
  assert.equal(at(6.5, 90), 'easy');
  assert.equal(recoveryFor([], '2026-03-17'), null);
});

test('heat map levels, empty days and future days', () => {
  const today = '2026-03-18'; // Wednesday
  const weeks = buildHeatmap([
    day('2026-03-18', { steps: 12000, sleepScore: 90, workouts: 1 }),
    day('2026-03-17', { steps: 2000, sleepScore: 50 }),
    day('2026-03-16', { steps: 12000 }),
  ], today, 10000, 4);
  assert.equal(weeks.length, 4);
  const last = weeks[3];
  assert.equal(last[3]?.date, today);
  assert.equal(last[3]?.level, 3);
  assert.deepEqual([last[2]?.level, last[2]?.hasData], [0, true]);
  assert.equal(last[1]?.level, 1);
  assert.deepEqual([last[0]?.level, last[0]?.hasData], [0, false]);
  assert.equal(last[4], null);
});

test('streak survives until the day ends, then resets', () => {
  const days = ['2026-03-14', '2026-03-15', '2026-03-16'];
  assert.deepEqual(visitStreak(days, '2026-03-16'), { current: 3, longest: 3 });
  assert.equal(visitStreak(days, '2026-03-17').current, 3);
  assert.deepEqual(visitStreak(days, '2026-03-18'), { current: 0, longest: 3 });
  assert.equal(visitStreak([], '2026-03-18').current, 0);
});

test('streak runs across clock changes', () => {
  for (const start of ['2026-03-05', '2026-03-26', '2026-10-22', '2026-10-29']) {
    const days = Array.from({ length: 10 }, (_, i) => addDays(start, i));
    assert.equal(new Set(days).size, 10);
    assert.equal(visitStreak(days, days[9]).current, 10);
  }
});

test('habit links need five nights each way and a real difference', () => {
  const points = nights('2026-03-20', 11).map((p, i) => ({ ...p, sleepScore: i % 2 ? 75 : 85 }));
  const log: HabitLog = Object.fromEntries(points.map((p, i) => [p.date, i % 2 ? [] : ['journal']]));
  const opened = points.map(p => p.date);
  const links = habitLinks(points, log, opened);
  assert.equal(links.length, 1);
  assert.deepEqual([links[0].habit.id, links[0].withScore, links[0].withoutScore], ['journal', 85, 75]);
  assert.equal(habitLinks(points, log, opened, ['journal']).length, 0);
  assert.equal(habitLinks(points.slice(0, 9), log, opened).length, 0);
  assert.equal(habitLinks(points.map(p => ({ ...p, sleepScore: 80 })), log, opened).length, 0);
});

test('advice names a late night, and always has something to say', () => {
  const points = nights('2026-03-17', 10);
  points[9].bedtimeMinutes = 30;
  const late = adviceFor(points, '2026-03-17', []);
  assert.equal(late.id, 'late');
  assert.match(late.text, /90 minutes later.*11:00 PM/);
  points[9].bedtimeMinutes = -150;
  assert.notEqual(adviceFor(points, '2026-03-17', []).id, 'late');
  assert.ok(adviceFor([], '2026-03-17', []).text.length > 0);
});

test('trends leave gaps for missing days instead of zeros', () => {
  const points = nights('2026-03-17', 7).filter(p => p.date !== '2026-03-14');
  const t = buildTrend(points, SLEEP_HOURS_METRIC, 'week', '2026-03-17');
  assert.equal(t.points.length, 7);
  assert.equal(t.points[3].value, null);
  assert.equal(t.average, 8);
});

test('today still filling up does not drag the average down', () => {
  const points = [day('2026-03-16', { steps: 10000 }), day('2026-03-17', { steps: 100 })];
  const t = buildTrend(points, metric('steps'), 'week', '2026-03-17');
  assert.equal(t.average, 10000);
  assert.equal(t.points[6].value, 100);
});

test('weekly buckets are whole weeks ending today', () => {
  const points = Array.from({ length: 91 }, (_, i) => day(addDays('2026-06-30', -i), { workouts: 1 })).reverse();
  const t = buildTrend(points, metric('workouts'), 'quarter', '2026-06-30');
  assert.equal(t.bucket, 'week');
  assert.equal(t.points.length, 13);
  assert.ok(t.points.every(p => p.value === 7));
});

test('all time covers every day once, by month when long', () => {
  const start = '2023-05-10', today = '2026-03-17';
  const points = [day(start, { steps: 5000 }), day(today, { steps: 5000 })];
  const t = buildTrend(points, metric('steps'), 'all', today);
  assert.equal(t.bucket, 'month');
  assert.equal(t.points[0].from, start);
  assert.equal(t.points.at(-1)!.to, today);
  t.points.slice(1).forEach((p, i) => assert.equal(p.from, addDays(t.points[i].to, 1)));
});

test('lines break at gaps and never overshoot the data', () => {
  assert.equal(splitRuns([{ x: 0, y: 0 }, null, { x: 2, y: 1 }, { x: 3, y: 1 }]).length, 2);
  const path = smoothPath([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 20, y: 100 }, { x: 30, y: 100 }]);
  const ys = [...path.matchAll(/,(-?[\d.]+)/g)].map(m => Number(m[1]));
  assert.ok(Math.min(...ys) >= 0 && Math.max(...ys) <= 100);
});

const ALL_ON = { windDown: true, caffeine: true, morningScore: true };

test('reminders use the usual bed and wake times', () => {
  const plan = planReminders(ALL_ON, { bedtime: -60, wake: 420 }, new Date(2026, 2, 17, 6, 0), false);
  assert.deepEqual(plan.daily.map(d => [d.id, d.hour, d.minute]), [['wind-down', 22, 15], ['caffeine', 11, 45]]);
  assert.equal(plan.morning.length, 14);
  assert.equal(plan.morning[0].id, 'morning-2026-03-17');
  assert.ok(plan.morning.every(m => m.date.getHours() === 7 && m.date.getMinutes() === 30));
});

test('a morning already handled or already past is not scheduled again', () => {
  const usual = { bedtime: -60, wake: 420 };
  assert.equal(planReminders(ALL_ON, usual, new Date(2026, 2, 17, 6, 0), true).morning[0].id, 'morning-2026-03-18');
  assert.equal(planReminders(ALL_ON, usual, new Date(2026, 2, 17, 9, 0), false).morning[0].id, 'morning-2026-03-18');
  const off = planReminders({ windDown: false, caffeine: false, morningScore: false }, usual, new Date(), false);
  assert.equal(off.daily.length + off.morning.length, 0);
});

test('usual times fall back for new users', () => {
  assert.deepEqual(usualTimes([]), { bedtime: -60, wake: 420 });
});

test('half a night does not send a morning score', () => {
  const wokeAt = (h: number, m = 0) => new Date(2026, 2, 17, h, m).toISOString();
  const at = (h: number, m = 0) => new Date(2026, 2, 17, h, m);
  assert.equal(isNightFinished({ hours: 4, wokeAt: wokeAt(3) }, 420, at(3, 30)), false);
  assert.equal(isNightFinished({ hours: 7, wokeAt: wokeAt(6, 55) }, 420, at(7)), false);
  assert.equal(isNightFinished({ hours: 7, wokeAt: wokeAt(6, 45) }, 420, at(7)), true);
  assert.equal(isNightFinished({ hours: 1, wokeAt: wokeAt(6) }, 420, at(7)), false);
});

test('steps today run against an average day', () => {
  const at = (key: string, h: number) => { const d = parseLocalDate(key); d.setHours(h); return d; };
  const t = buildTodaySteps([
    { start: at('2026-03-15', 9), value: 1000 }, { start: at('2026-03-15', 18), value: 3000 },
    { start: at('2026-03-16', 9), value: 3000 },
    { start: at('2026-03-17', 8), value: 500 },
  ], at('2026-03-17', 10));
  assert.equal(t.today.length, 11);
  assert.equal(t.today[10], 500);
  assert.equal(t.average[10], 2000);
  assert.equal(t.average[23], 3500);
  assert.equal(t.usualNow, 2000);
});

test('usual steps by now counts only the part of the hour gone by', () => {
  const at = (h: number, m = 0) => new Date(2026, 2, 17, h, m);
  const yesterday = new Date(2026, 2, 16, 9);
  const t = buildTodaySteps([{ start: yesterday, value: 1000 }], at(9, 15));
  assert.equal(t.hourNow, 9.25);
  assert.equal(t.usualNow, 250);
  assert.equal(buildTodaySteps([], at(9, 15)).usualNow, null);
});

test('the score equals the sum of the parts shown', () => {
  for (let m = 200; m <= 480; m += 7) {
    const parts = scoreParts({ hours: m / 60, bedtimeMinutes: -60 + m / 9, awakeMinutes: m / 12 }, -60);
    const shown = Math.round(parts.duration) + Math.round(parts.bedtime!) + Math.round(parts.interruptions!);
    assert.equal(totalScore(parts), shown);
  }
});

test('catch-up advice does not ask for a bedtime already met', () => {
  const points = nights('2026-03-17', 10).map(p => ({ ...p, sleepHours: 7 }));
  assert.match(adviceFor(points, '2026-03-17', []).text, /asleep by 10:30 PM/);
  points[9].bedtimeMinutes = -100;
  assert.match(adviceFor(points, '2026-03-17', []).text, /Another like it/);
});

test('a blank night counts as a no only between ticks, on a day Tempo was opened', () => {
  const log: HabitLog = { '2026-03-22': ['journal'], '2026-03-23': [], '2026-03-26': ['meditate'] };
  const opened = ['2026-03-20', '2026-03-22', '2026-03-23', '2026-03-25', '2026-03-26', '2026-03-28'];
  assert.deepEqual([...answeredNights(log, opened)].sort(), ['2026-03-22', '2026-03-23', '2026-03-25', '2026-03-26']);
  assert.equal(answeredNights({ '2026-03-23': [] }, opened).size, 0);
});

test('lessons use your own numbers, and say nothing without enough nights', () => {
  const end = '2026-03-17';
  const points = nights(end, 14, { sleepHours: 6.5, awakeMinutes: 20 });
  points[12].sleepHours = 5.5;
  assert.match(yourNights('duration', points, end)!, /6h 21m/);
  assert.match(yourNights('regularity', points, end)!, /11:00 PM.* 0 minutes/);
  assert.match(yourNights('debt', points, end)!, /about 12 hours more/);
  assert.match(yourNights('interruptions', points, end)!, /20 minutes a night/);
  assert.match(yourNights('colds', points, end)!, /^1 of your last 14 nights was under/);
  assert.match(yourNights('caffeine', points, end)!, /last coffee would be around 2:00 PM/);
  for (const l of LESSONS) assert.equal(yourNights(l.id, points.slice(0, 2), end), null, l.id);
});

test('every lesson cites a paper, and the daily one skips what is already linked', () => {
  assert.equal(new Set(LESSONS.map(l => l.id)).size, LESSONS.length);
  for (const l of LESSONS) assert.match(l.study.url, /^https:\/\/pubmed\.ncbi\.nlm\.nih\.gov\/\d+\/$/, l.id);
  for (let day = 0; day < 30; day++) {
    const pick = lessonOfTheDay(day, ['memory', 'debt']);
    assert.ok(pick.group === 'why' && pick.id !== 'memory' && pick.id !== 'debt');
    assert.notEqual(pick.id, lessonOfTheDay(day + 1, ['memory', 'debt']).id);
  }
});
