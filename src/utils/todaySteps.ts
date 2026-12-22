import { localDateKey } from './localDate';

export interface TodaySteps {
  today: number[];   // running total at the end of each hour so far
  average: number[]; // the same for a typical day, all 24 hours; empty without history
}

export function buildTodaySteps(hours: { start: Date; value: number }[], now: Date): TodaySteps {
  const byDay = new Map<string, number[]>();
  hours.forEach(({ start, value }) => {
    const key = localDateKey(start);
    if (!byDay.has(key)) byDay.set(key, new Array(24).fill(0));
    byDay.get(key)![start.getHours()] += value;
  });
  const running = (day: number[]) => {
    let total = 0;
    return day.map(v => (total += v));
  };
  const todayKey = localDateKey(now);
  const today = running(byDay.get(todayKey) ?? new Array(24).fill(0)).slice(0, now.getHours() + 1);
  const past = [...byDay.entries()].filter(([key]) => key !== todayKey).map(([, day]) => running(day));
  const average = past.length === 0
    ? []
    : Array.from({ length: 24 }, (_, h) => past.reduce((sum, day) => sum + day[h], 0) / past.length);
  return { today, average };
}
