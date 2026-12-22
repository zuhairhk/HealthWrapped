import { DailyDataPoint, HabitId } from '../types/health';

export interface Habit {
  id: HabitId;
  label: string;
  icon: string;
  did: string; // completes "On nights you ..."
}

export const HABITS: Habit[] = [
  { id: 'noCaffeine', label: 'No caffeine after noon', icon: 'cafe-outline', did: 'skipped caffeine after noon' },
  { id: 'noScreens', label: 'No screens before bed', icon: 'phone-portrait-outline', did: 'put screens away before bed' },
  { id: 'journal', label: 'Journaled', icon: 'book-outline', did: 'journaled' },
  { id: 'meditate', label: 'Meditated', icon: 'leaf-outline', did: 'meditated' },
];

// Keyed by the morning you woke up, like sleep nights. An entry means that
// night was answered, so a missing habit in it is a "no", not an unknown.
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

// Habits whose nights score noticeably higher. This is a link, not proof of a cause.
export function habitLinks(points: DailyDataPoint[], log: HabitLog, hidden: HabitId[] = []): HabitLink[] {
  const answered = points.filter(p => p.sleepScore != null && log[p.date]);
  return HABITS
    .filter(h => !hidden.includes(h.id))
    .map(habit => {
      const yes = answered.filter(p => log[p.date].includes(habit.id)).map(p => p.sleepScore!);
      const no = answered.filter(p => !log[p.date].includes(habit.id)).map(p => p.sleepScore!);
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
