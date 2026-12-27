import { localDateKey } from './localDate';

export interface DaySteps {
  day: number[];     // running total at the end of each hour so far
  average: number[]; // the same for a typical day, all 24 hours; empty without history
  hourNow: number;   // time of day in hours, so 10:30 is 10.5
  usualNow: number | null; // a typical day's total at this exact time
}

export function buildDaySteps(hours: { start: Date; value: number }[], now: Date): DaySteps {
  const byDay = new Map<string, number[]>();
  hours.forEach(({ start, value }) => {
    const key = localDateKey(start);
    if (!byDay.has(key)) byDay.set(key, new Array(24).fill(0));
    byDay.get(key)![start.getHours()] += value;
  });
  const running = (hours: number[]) => {
    let total = 0;
    return hours.map(v => (total += v));
  };
  const key = localDateKey(now);
  const day = running(byDay.get(key) ?? new Array(24).fill(0)).slice(0, now.getHours() + 1);
  const past = [...byDay.entries()].filter(([k]) => k !== key).map(([, hoursOf]) => running(hoursOf));
  const average = past.length === 0
    ? []
    : Array.from({ length: 24 }, (_, h) => past.reduce((sum, day) => sum + day[h], 0) / past.length);
  const hourNow = now.getHours() + now.getMinutes() / 60;
  const h = now.getHours();
  const before = h > 0 ? average[h - 1] : 0;
  const usualNow = average.length > 0 ? before + (average[h] - before) * (hourNow - h) : null;
  return { day, average, hourNow, usualNow };
}
