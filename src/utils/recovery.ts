import { DailyDataPoint } from '../types/health';
import { addDays } from './localDate';
import { hasSleep, HIGH_SCORE, OK_SCORE, SLEEP_GOAL_HOURS } from './sleepScore';

export type RecoveryLevel = 'recovered' | 'steady' | 'easy';

export interface Recovery {
  level: RecoveryLevel;
  label: string;
  message: string;
  debtHours: number | null;
}

const MIN_DEBT_NIGHTS = 4;
export const HIGH_DEBT_HOURS = 7;
const SOME_DEBT_HOURS = 5;

// Hours short of the goal over the 7 nights ending on `date`. Longer nights and
// naps pay it back. Null when too few nights were recorded to say.
export function sleepDebt(points: DailyDataPoint[], date: string): number | null {
  const from = addDays(date, -6);
  const nights = points.filter(p => p.date >= from && p.date <= date && hasSleep(p));
  if (nights.length < MIN_DEBT_NIGHTS) return null;
  const short = nights.reduce((sum, p) => sum + SLEEP_GOAL_HOURS - p.sleepHours! - (p.napHours ?? 0), 0);
  return Math.max(0, short);
}

const COPY: Record<RecoveryLevel, { label: string; message: string }> = {
  recovered: { label: 'Recovered', message: 'A good day for something demanding.' },
  steady: { label: 'Steady', message: 'Keep to your normal routine today.' },
  easy: { label: 'Go easy', message: 'Take it lighter today and protect tonight.' },
};

export function recoveryFor(points: DailyDataPoint[], date: string): Recovery | null {
  const score = points.find(p => p.date === date)?.sleepScore;
  if (score == null) return null;
  const debtHours = sleepDebt(points, date);
  const debt = debtHours ?? 0;
  const level: RecoveryLevel =
    score < OK_SCORE || debt >= HIGH_DEBT_HOURS ? 'easy'
    : score >= HIGH_SCORE && debt < SOME_DEBT_HOURS ? 'recovered'
    : 'steady';
  return { level, ...COPY[level], debtHours };
}
