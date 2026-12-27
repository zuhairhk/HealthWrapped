import { DailyDataPoint } from '../types/health';
import { LessonId } from './lessons';
import { addDays } from './localDate';

export type HabitKind = 'day' | 'night';

export interface Habit {
  id: string;
  kind: HabitKind;
  label: string;
  added: string;    // first day it counts, or '' for since the start
  removed?: string; // first day it no longer counts. Kept so past days still add up.
}

// Bedtime habits, keyed by the morning you woke up. Only what was done is ticked.
export type HabitLog = Record<string, string[]>;

// Daily habits, keyed by day and then habit. No entry means not answered.
export const STATUSES = ['done', 'partial', 'missed'] as const;
export type HabitStatus = typeof STATUSES[number];
export type StatusLog = Record<string, Record<string, HabitStatus>>;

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

// Bedtime habits stay in the list, marked as removed, because past nights still need them
export function removeHabit(habits: Habit[], id: string, date: string): Habit[] {
  return habits
    .filter(h => h.id !== id || h.kind === 'night')
    .map(h => (h.id === id ? { ...h, removed: date } : h));
}

// After the check-ins are deleted, today is day one again
export function restartHabits(habits: Habit[], today: string): Habit[] {
  return habits.filter(h => h.removed == null).map(h => ({ ...h, added: h.kind === 'day' ? today : '' }));
}

// ─── Daily habits ────────────────────────────────────────────────────────────

export function setStatus(log: StatusLog, id: string, date: string, status: HabitStatus | null): StatusLog {
  const { [id]: _, ...rest } = log[date] ?? {};
  return { ...log, [date]: status ? { ...rest, [id]: status } : rest };
}

export function forgetHabit(log: StatusLog, id: string): StatusLog {
  return Object.keys(log).reduce((next, date) => setStatus(next, id, date, null), log);
}

// Before Done, Partial and Missed, a daily habit was only ever ticked
export const statusesFromTicks = (log: HabitLog): StatusLog =>
  Object.fromEntries(Object.entries(log).map(([date, ids]) => [date, Object.fromEntries(ids.map(id => [id, 'done' as const]))]));

export const GRID_DAYS = 40;

// The 40 days ending today, or an earlier 40 when `date` is further back
export function gridDates(date: string, today: string): string[] {
  let end = today;
  while (date <= addDays(end, -GRID_DAYS)) end = addDays(end, -GRID_DAYS);
  return Array.from({ length: GRID_DAYS }, (_, i) => addDays(end, i - GRID_DAYS + 1));
}

// Partial days keep a streak going. Today only ends one if it is marked as missed.
export function habitStreaks(log: StatusLog, id: string, today: string): { current: number; best: number } {
  const kept = (date: string) => log[date]?.[id] === 'done' || log[date]?.[id] === 'partial';
  const days = Object.keys(log).filter(d => d <= today && kept(d)).sort();
  let best = 0, run = 0;
  days.forEach((d, i) => {
    run = i > 0 && addDays(days[i - 1], 1) === d ? run + 1 : 1;
    best = Math.max(best, run);
  });
  const last = days[days.length - 1];
  const alive = last === today || (last === addDays(today, -1) && log[today]?.[id] !== 'missed');
  return { current: alive ? run : 0, best };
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
