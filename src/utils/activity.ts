import { DailyDataPoint } from '../types/health';
import { addDays, parseLocalDate } from './localDate';
import { HIGH_SCORE } from './sleepScore';

export interface HeatDay {
  date: string;
  hasData: boolean;
  sleptWell: boolean;
  hitSteps: boolean;
  trained: boolean;
  level: 0 | 1 | 2 | 3;
}

const TRAINED_MINUTES = 30;

// Columns are weeks starting Sunday, ending with the current one. Days after today are null.
export function buildHeatmap(
  points: DailyDataPoint[],
  today: string,
  dailyStepGoal: number,
  weeks: number
): (HeatDay | null)[][] {
  const byDate = new Map(points.map(p => [p.date, p]));
  const firstDay = addDays(today, -parseLocalDate(today).getDay() - (weeks - 1) * 7);
  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const date = addDays(firstDay, w * 7 + d);
      if (date > today) return null;
      const p = byDate.get(date);
      const sleptWell = (p?.sleepScore ?? 0) >= HIGH_SCORE;
      const hitSteps = (p?.steps ?? 0) >= dailyStepGoal;
      const trained = (p?.workouts ?? 0) > 0 || (p?.exerciseMinutes ?? 0) >= TRAINED_MINUTES;
      return {
        date,
        hasData: !!p && (p.steps > 0 || p.sleepScore != null || trained),
        sleptWell,
        hitSteps,
        trained,
        level: (Number(sleptWell) + Number(hitSteps) + Number(trained)) as HeatDay['level'],
      };
    })
  );
}

export interface VisitStreak {
  current: number;
  longest: number;
}

export function visitStreak(openDays: string[], today: string): VisitStreak {
  const days = [...new Set(openDays)].sort();
  let longest = 0;
  let run = 0;
  let prev: string | null = null;
  days.forEach(day => {
    run = prev !== null && addDays(prev, 1) === day ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = day;
  });
  // Yesterday still counts: today isn't over yet
  const alive = prev === today || prev === addDays(today, -1);
  return { current: alive ? run : 0, longest };
}
