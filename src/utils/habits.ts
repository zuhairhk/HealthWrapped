import { DailyDataPoint } from '../types/health';
import { LessonId } from './lessons';
import { addDays, parseLocalDate } from './localDate';

export type HabitKind = 'day' | 'night';

export interface Habit {
  id: string;
  kind: HabitKind;
  label: string;
  added: string;    // first day it counts, or '' for since the start
  removed?: string; // first day it no longer counts. Kept so past days still add up.
}

// Day habits are keyed by the day itself, night habits by the morning you woke up.
// Only what was done is ticked, so a day can be blank.
export type HabitLog = Record<string, string[]>;

export const MAX_HABITS = 4;
export const MAX_HABIT_LENGTH = 40;

// Bedtime habits Tempo knows the science for. Anything the user types still
// works, it just has no lesson behind it.
interface NightPreset {
  id: string;
  label: string;
  icon: string;
  did: string; // completes "On nights you ..."
  lesson: LessonId;
}

const NIGHT_PRESETS: NightPreset[] = [
  { id: 'noCaffeine', label: 'No caffeine after noon', icon: 'cafe-outline', did: 'skipped caffeine after noon', lesson: 'caffeine' },
  { id: 'noScreens', label: 'No screens before bed', icon: 'phone-portrait-outline', did: 'put screens away before bed', lesson: 'screens' },
  { id: 'journal', label: 'Journaled', icon: 'book-outline', did: 'journaled', lesson: 'writing' },
  { id: 'meditate', label: 'Meditated', icon: 'leaf-outline', did: 'meditated', lesson: 'meditation' },
];

export const SUGGESTIONS: Record<HabitKind, string[]> = {
  day: ['10,000 steps', 'Walk for 30 minutes', 'Stretch', 'Drink enough water'],
  night: NIGHT_PRESETS.map(p => p.label),
};

const sameLabel = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

export function describeHabit(habit: Habit): { icon: string; did: string; lesson?: LessonId } {
  return NIGHT_PRESETS.find(p => habit.kind === 'night' && sameLabel(p.label, habit.label))
    ?? { icon: 'checkmark-circle-outline', did: `ticked \u201C${habit.label}\u201D` };
}

// What everyone starts with. `hidden` carries over habits switched off before habits could be edited.
export function starterHabits(hidden: string[] = []): Habit[] {
  return NIGHT_PRESETS.filter(p => !hidden.includes(p.id)).map(({ id, label }) => ({ id, kind: 'night', label, added: '' }));
}

export const isActive = (habit: Habit, date: string) =>
  habit.added <= date && (habit.removed == null || date < habit.removed);

export const activeHabits = (habits: Habit[], kind: HabitKind, date: string) =>
  habits.filter(h => h.kind === kind && isActive(h, date));

export function canAddHabit(habits: Habit[], kind: HabitKind, label: string, date: string): boolean {
  const current = activeHabits(habits, kind, date);
  return label.trim() !== '' && current.length < MAX_HABITS && !current.some(h => sameLabel(h.label, label));
}

export function addHabit(habits: Habit[], kind: HabitKind, label: string, date: string, id: string): Habit[] {
  if (!canAddHabit(habits, kind, label, date)) return habits;
  // Removed by mistake a moment ago: put it back with its history
  const undo = habits.find(h => h.kind === kind && h.removed === date && sameLabel(h.label, label));
  if (undo) {
    const { removed, ...restored } = undo;
    return [...habits.filter(h => h !== undo), restored];
  }
  return [...habits, { id, kind, label: label.trim().slice(0, MAX_HABIT_LENGTH), added: date }];
}

export function removeHabit(habits: Habit[], id: string, date: string): Habit[] {
  return habits.map(h => (h.id === id ? { ...h, removed: date } : h));
}

// After the check-ins are deleted, today is day one again
export function restartHabits(habits: Habit[], today: string): Habit[] {
  return habits.filter(h => h.removed == null).map(h => ({ ...h, added: h.kind === 'day' ? today : '' }));
}

// ─── Heat map ────────────────────────────────────────────────────────────────

export interface HeatDay {
  date: string;
  done: number;
  total: number; // habits being tracked that day; 0 means nothing to measure
  level: 0 | 1 | 2 | 3 | 4;
}

// Columns are weeks starting Sunday, ending with the current one. Days after today are null.
// Shade is the share of that day's habits done, so adding a habit never fades past days.
export function buildHeatmap(habits: Habit[], log: HabitLog, today: string, weeks: number): (HeatDay | null)[][] {
  const firstDay = addDays(today, -parseLocalDate(today).getDay() - (weeks - 1) * 7);
  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const date = addDays(firstDay, w * 7 + d);
      if (date > today) return null;
      const tracked = activeHabits(habits, 'day', date);
      const done = tracked.filter(h => (log[date] ?? []).includes(h.id)).length;
      const level = done === 0 ? 0 : Math.ceil((done / tracked.length) * 4);
      return { date, done, total: tracked.length, level: level as HeatDay['level'] };
    })
  );
}

// ─── Links with sleep ────────────────────────────────────────────────────────

export interface HabitLink {
  habit: Habit;
  withScore: number;
  withoutScore: number;
}

const MIN_LINK_NIGHTS = 5;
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
export function habitLinks(points: DailyDataPoint[], log: HabitLog, openDays: string[], habits: Habit[]): HabitLink[] {
  const nights = answeredNights(log, openDays);
  const answered = points.filter(p => p.sleepScore != null && nights.has(p.date));
  return habits
    .filter(h => h.kind === 'night' && h.removed == null)
    .map(habit => {
      // Nights before it was added say nothing about whether it was done
      const tracked = answered.filter(p => isActive(habit, p.date));
      const did = (p: DailyDataPoint) => (log[p.date] ?? []).includes(habit.id);
      const yes = tracked.filter(did).map(p => p.sleepScore!);
      const no = tracked.filter(p => !did(p)).map(p => p.sleepScore!);
      if (yes.length < MIN_LINK_NIGHTS || no.length < MIN_LINK_NIGHTS) return null;
      const link: HabitLink = { habit, withScore: Math.round(mean(yes)), withoutScore: Math.round(mean(no)) };
      return link.withScore - link.withoutScore >= MIN_LINK_POINTS ? link : null;
    })
    .filter((x): x is HabitLink => x !== null)
    .sort((a, b) => (b.withScore - b.withoutScore) - (a.withScore - a.withoutScore));
}
