import { DailyDataPoint, HabitId } from '../types/health';
import { LessonId } from './lessons';

export interface Habit {
  id: HabitId;
  label: string;
  icon: string;
  did: string; // completes "On nights you ..."
  lesson: LessonId;
}

export const HABITS: Habit[] = [
  { id: 'noCaffeine', label: 'No caffeine after noon', icon: 'cafe-outline', did: 'skipped caffeine after noon', lesson: 'caffeine' },
  { id: 'noScreens', label: 'No screens before bed', icon: 'phone-portrait-outline', did: 'put screens away before bed', lesson: 'screens' },
  { id: 'journal', label: 'Journaled', icon: 'book-outline', did: 'journaled', lesson: 'writing' },
  { id: 'meditate', label: 'Meditated', icon: 'leaf-outline', did: 'meditated', lesson: 'meditation' },
];

// Keyed by the morning you woke up, like sleep nights. Only what was done is
// ticked, so a night can be blank.
export type HabitLog = Record<string, HabitId[]>;

export interface HabitLink {
  habit: Habit;
  withScore: number;
  withoutScore: number;
  withNights: number;
  withoutNights: number;
}

export const MIN_LINK_NIGHTS = 5;
const MIN_LINK_POINTS = 3;

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

// A blank night means "did none of these" only if Tempo was opened that day and
// it falls between days with a tick. Otherwise the card was probably just ignored.
export function answeredNights(log: HabitLog, openDays: string[]): Set<string> {
  const ticked = Object.keys(log).filter(d => log[d].length > 0).sort();
  if (ticked.length === 0) return new Set();
  const [first, last] = [ticked[0], ticked[ticked.length - 1]];
  return new Set([...ticked, ...openDays.filter(d => d > first && d < last)]);
}

// Habits whose nights score noticeably higher. This is a link, not proof of a cause.
export function habitLinks(points: DailyDataPoint[], log: HabitLog, openDays: string[], hidden: HabitId[] = []): HabitLink[] {
  const nights = answeredNights(log, openDays);
  const answered = points.filter(p => p.sleepScore != null && nights.has(p.date));
  const did = (date: string, id: HabitId) => (log[date] ?? []).includes(id);
  return HABITS
    .filter(h => !hidden.includes(h.id))
    .map(habit => {
      const yes = answered.filter(p => did(p.date, habit.id)).map(p => p.sleepScore!);
      const no = answered.filter(p => !did(p.date, habit.id)).map(p => p.sleepScore!);
      if (yes.length < MIN_LINK_NIGHTS || no.length < MIN_LINK_NIGHTS) return null;
      const link: HabitLink = {
        habit,
        withScore: Math.round(mean(yes)),
        withoutScore: Math.round(mean(no)),
        withNights: yes.length,
        withoutNights: no.length,
      };
      return link.withScore - link.withoutScore >= MIN_LINK_POINTS ? link : null;
    })
    .filter((x): x is HabitLink => x !== null)
    .sort((a, b) => (b.withScore - b.withoutScore) - (a.withScore - a.withoutScore));
}
