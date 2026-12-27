import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DailyDataPoint } from '../src/types/health';
import { adviceFor } from '../src/utils/advice';
import { LESSONS, lessonOfTheDay, yourNights } from '../src/utils/lessons';
import {
  activeHabits, addHabit, answeredNights, canAddHabit, forgetHabit, gridDates, Habit, habitLinks, HabitLog, habitStreaks, removeHabit, restartHabits,
  setStatus, starterHabits, statusesFromTicks, StatusLog,
} from '../src/utils/habits';
import { smoothPath, splitRuns } from '../src/utils/linePath';
import { addDays, parseLocalDate } from '../src/utils/localDate';
import { buildDailyPoints } from '../src/utils/periodSummary';
import { recoveryFor, sleepDebt } from '../src/utils/recovery';
import { isNightFinished, MAX_REMINDERS, planReminders, readReminders, reminderTime, saveReminder, usualTimes } from '../src/utils/reminders';
import { buildSleepNights, RawSleepSample } from '../src/utils/sleep';
import { clockDistance, scoreParts, totalScore, usualBedtime, withSleepScores } from '../src/utils/sleepScore';
import { buildDaySteps } from '../src/utils/daySteps';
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

const dayHabit = (id: string, added: string, removed?: string): Habit => ({ id, kind: 'day', label: id, added, removed });

test('any past day can be filled in, changed and cleared', () => {
  let log: StatusLog = {};
  log = setStatus(log, 'read', '2026-12-10', 'partial'); // before the habit was even added
  log = setStatus(log, 'walk', '2026-12-10', 'done');
  log = setStatus(log, 'read', '2026-12-10', 'done');
  assert.deepEqual(log, { '2026-12-10': { walk: 'done', read: 'done' } });
  assert.deepEqual(setStatus(log, 'read', '2026-12-10', null), { '2026-12-10': { walk: 'done' } });
  assert.deepEqual(forgetHabit(log, 'walk'), { '2026-12-10': { read: 'done' } });
});

test('ticks from the last version become Done', () => {
  assert.deepEqual(statusesFromTicks({ '2026-12-10': ['a', 'b'], '2026-12-11': [] }),
    { '2026-12-10': { a: 'done', b: 'done' }, '2026-12-11': {} });
});

test('the grid is 40 days in a row, and pages back to reach older ones', () => {
  for (const today of ['2026-03-12', '2026-04-02', '2026-10-29', '2026-11-05']) {
    const dates = gridDates(today, today);
    assert.equal(dates.length, 40);
    assert.equal(dates[39], today);
    assert.ok(dates.every((d, i) => i === 0 || addDays(dates[i - 1], 1) === d));
    assert.deepEqual(gridDates(dates[0], today), dates);
    const older = gridDates(addDays(dates[0], -1), today);
    assert.equal(older[39], addDays(dates[0], -1));
  }
});

test('streaks: partial counts, a missed or blank day ends it, today still has time', () => {
  const today = '2026-03-10';
  const log = (statuses: Record<string, 'done' | 'partial' | 'missed'>): StatusLog =>
    Object.fromEntries(Object.entries(statuses).map(([d, s]) => [`2026-03-${d}`, { a: s }]));
  const of = (l: StatusLog) => { const { current, best } = habitStreaks(l, 'a', today); return [current, best]; };
  assert.deepEqual(of({}), [0, 0]);
  assert.deepEqual(of(log({ '07': 'done', '08': 'partial', '09': 'done' })), [3, 3]);
  assert.deepEqual(of(log({ '07': 'done', '08': 'partial', '09': 'done', '10': 'done' })), [4, 4]);
  assert.deepEqual(of(log({ '08': 'done', '09': 'done', '10': 'missed' })), [0, 2]);
  assert.deepEqual(of(log({ '03': 'done', '04': 'done', '05': 'done', '06': 'missed', '09': 'done' })), [1, 3]);
  assert.deepEqual(of(log({ '07': 'done', '08': 'done' })), [0, 2]);
  assert.deepEqual(of({ '2026-03-09': { b: 'done' } }), [0, 0]);
});

test('removing a daily habit deletes it, so the name can be used again', () => {
  const habits = [dayHabit('a', '2026-03-15'), ...starterHabits()];
  assert.deepEqual(removeHabit(habits, 'a', '2026-03-18').map(h => h.id), starterHabits().map(h => h.id));
  assert.equal(removeHabit(habits, 'journal', '2026-03-18').find(h => h.id === 'journal')?.removed, '2026-03-18');
});

test('habits: four at most, no blanks or repeats, each tracker separate', () => {
  const on = '2026-03-18';
  let habits = starterHabits();
  assert.equal(activeHabits(habits, 'night', on).length, 4);
  assert.equal(canAddHabit(habits, 'night', 'Read', on), false);
  assert.equal(canAddHabit(habits, 'day', '   ', on), false);
  habits = addHabit(habits, 'day', '  10,000 steps ', on, 'x');
  assert.equal(activeHabits(habits, 'day', on)[0].label, '10,000 steps');
  assert.equal(canAddHabit(habits, 'day', '10,000 STEPS', on), false);
  habits = addHabit(removeHabit(habits, 'journal', on), 'night', 'Read', on, 'r');
  assert.deepEqual(activeHabits(habits, 'night', on).map(h => h.label).sort(), ['Meditated', 'No caffeine after noon', 'No screens before bed', 'Read']);
});

test('removing a habit by mistake and adding it back keeps its history', () => {
  const removed = removeHabit(starterHabits(), 'journal', '2026-03-18');
  const back = addHabit(removed, 'night', 'journaled', '2026-03-18', 'new');
  assert.deepEqual(back.find(h => h.id === 'journal'), { id: 'journal', kind: 'night', label: 'Journaled', added: '' });
  assert.equal(back.length, 4);
  // Days later it starts fresh, so the gap is not read as nights it was skipped
  assert.equal(addHabit(removed, 'night', 'Journaled', '2026-03-25', 'new').find(h => h.id === 'new')?.added, '2026-03-25');
});

test('habits hidden in the last version stay hidden, and deleting history keeps the list', () => {
  assert.deepEqual(starterHabits(['journal', 'meditate']).map(h => h.id), ['noCaffeine', 'noScreens']);
  const habits = [dayHabit('a', '2026-03-01'), dayHabit('gone', '2026-03-01', '2026-03-05'), ...starterHabits(['noScreens'])];
  assert.deepEqual(restartHabits(habits, '2026-03-18').map(h => [h.id, h.added]),
    [['a', '2026-03-18'], ['noCaffeine', ''], ['journal', ''], ['meditate', '']]);
});

test('habit links need five nights each way and a real difference', () => {
  const points = nights('2026-03-20', 11).map((p, i) => ({ ...p, sleepScore: i % 2 ? 75 : 85 }));
  const log: HabitLog = Object.fromEntries(points.map((p, i) => [p.date, i % 2 ? [] : ['journal']]));
  const opened = points.map(p => p.date);
  const habits = starterHabits();
  const links = habitLinks(points, log, opened, habits);
  assert.equal(links.length, 1);
  assert.deepEqual([links[0].habit.id, links[0].withScore, links[0].withoutScore], ['journal', 85, 75]);
  assert.equal(habitLinks(points, log, opened, starterHabits(['journal'])).length, 0);
  assert.equal(habitLinks(points.slice(0, 9), log, opened, habits).length, 0);
  assert.equal(habitLinks(points.map(p => ({ ...p, sleepScore: 80 })), log, opened, habits).length, 0);
  // One of your own, added too recently: earlier nights are not nights without it
  const own = (added: string): Habit[] => [{ id: 'journal', kind: 'night', label: 'Read', added }];
  assert.match(adviceFor(points, points[10].date, habitLinks(points, log, opened, own(''))).text, /ticked “Read”/);
  assert.equal(habitLinks(points, log, opened, own(points[4].date)).length, 0);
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

const ALL_ON = readReminders({ windDown: true, caffeine: true, morningScore: true });

test('reminders use the usual bed and wake times', () => {
  const plan = planReminders(ALL_ON, { bedtime: -60, wake: 420 }, new Date(2026, 2, 17, 6, 0), false);
  assert.deepEqual(plan.daily.map(d => [d.id, d.hour, d.minute]), [['windDown', 22, 15], ['caffeine', 11, 45]]);
  assert.equal(plan.morning.length, 14);
  assert.equal(plan.morning[0].id, 'morning-2026-03-17');
  assert.ok(plan.morning.every(m => m.date.getHours() === 7 && m.date.getMinutes() === 30));
});

test('a morning already handled or already past is not scheduled again', () => {
  const usual = { bedtime: -60, wake: 420 };
  assert.equal(planReminders(ALL_ON, usual, new Date(2026, 2, 17, 6, 0), true).morning[0].id, 'morning-2026-03-18');
  assert.equal(planReminders(ALL_ON, usual, new Date(2026, 2, 17, 9, 0), false).morning[0].id, 'morning-2026-03-18');
  const off = planReminders([], usual, new Date(), false);
  assert.equal(off.daily.length + off.morning.length, 0);
});

test('reminders keep a chosen time, and switches from the last version carry over', () => {
  const usual = { bedtime: -60, wake: 420 };
  assert.deepEqual(readReminders(undefined), []);
  assert.deepEqual(readReminders({ windDown: false, caffeine: true, morningScore: false }).map(r => r.id), ['caffeine']);
  const own = { id: 'own-1', label: 'Take magnesium', time: 21 * 60 + 5 };
  let list = saveReminder(ALL_ON, own);
  assert.deepEqual(readReminders(list), list);
  list = saveReminder(list, { id: 'morningScore', label: 'Sleep Score', time: 540 });
  assert.equal(list.length, 4);
  const plan = planReminders(list, usual, new Date(2026, 2, 17, 6, 0), false);
  assert.deepEqual(plan.daily.find(d => d.id === 'own-1'), { id: 'own-1', title: 'Take magnesium', body: '', hour: 21, minute: 5 });
  assert.equal(plan.morning[0].date.getHours(), 9);
  assert.equal(reminderTime({ id: 'windDown', label: '', time: null }, { bedtime: 30, wake: 420 }), 1425);
  for (let i = 0; i < 20; i++) list = saveReminder(list, { ...own, id: `own-${i}` });
  assert.equal(list.length, MAX_REMINDERS);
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
  const t = buildDaySteps([
    { start: at('2026-03-15', 9), value: 1000 }, { start: at('2026-03-15', 18), value: 3000 },
    { start: at('2026-03-16', 9), value: 3000 },
    { start: at('2026-03-17', 8), value: 500 },
  ], at('2026-03-17', 10));
  assert.equal(t.day.length, 11);
  assert.equal(t.day[10], 500);
  assert.equal(t.average[10], 2000);
  assert.equal(t.average[23], 3500);
  assert.equal(t.usualNow, 2000);
});

test('an earlier day shows all its hours against the days before it', () => {
  const at = (d: string, h: number) => { const x = parseLocalDate(d); x.setHours(h); return x; };
  const end = new Date(parseLocalDate('2026-03-17').getTime() - 1);
  const t = buildDaySteps([{ start: at('2026-03-15', 9), value: 1000 }, { start: at('2026-03-16', 20), value: 3000 }], end);
  assert.equal(t.day.length, 24);
  assert.equal(t.day[23], 3000);
  assert.equal(Math.round(t.usualNow!), 1000);
});

test('usual steps by now counts only the part of the hour gone by', () => {
  const at = (h: number, m = 0) => new Date(2026, 2, 17, h, m);
  const yesterday = new Date(2026, 2, 16, 9);
  const t = buildDaySteps([{ start: yesterday, value: 1000 }], at(9, 15));
  assert.equal(t.hourNow, 9.25);
  assert.equal(t.usualNow, 250);
  assert.equal(buildDaySteps([], at(9, 15)).usualNow, null);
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
