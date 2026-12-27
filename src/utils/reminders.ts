import { DailyDataPoint, Reminder } from '../types/health';
import { addDays, localDateKey, parseLocalDate } from './localDate';
import { hasSleep, median } from './sleepScore';

export interface DailyReminder { id: string; title: string; body: string; hour: number; minute: number }
export interface DatedReminder { id: string; title: string; body: string; date: Date }

export interface ReminderPlan {
  daily: DailyReminder[];
  morning: DatedReminder[];
}

export const MORNING_PREFIX = 'morning-';
const MORNING_DAYS = 14;
const WIND_DOWN_LEAD = 45;
const MORNING_DELAY = 30;
const DEFAULT_BEDTIME = -60;    // 11:00 PM
const DEFAULT_WAKE = 7 * 60;    // 7:00 AM

export const MAX_REMINDERS = 8;
export const MAX_REMINDER_LENGTH = 60; // fits a notification title

export interface ReminderPreset extends Reminder {
  follows?: string; // what a null time tracks
}

// Ones Tempo can write for you. Anything else is the user's own words.
export const REMINDER_PRESETS: ReminderPreset[] = [
  { id: 'morningScore', label: 'Sleep Score', time: null, follows: 'After I usually wake up' },
  { id: 'windDown', label: 'Wind down', time: null, follows: 'Before my usual bedtime' },
  { id: 'caffeine', label: 'Last call for caffeine', time: 11 * 60 + 45 },
];

export const presetFor = (id: string) => REMINDER_PRESETS.find(p => p.id === id);

// The last version saved an on or off switch for each preset
export function readReminders(saved: Reminder[] | Record<string, boolean> | undefined): Reminder[] {
  if (Array.isArray(saved)) return saved;
  return REMINDER_PRESETS.filter(p => saved?.[p.id]).map(({ id, label, time }) => ({ id, label, time }));
}

export function saveReminder(reminders: Reminder[], reminder: Reminder): Reminder[] {
  if (reminders.some(r => r.id === reminder.id)) return reminders.map(r => (r.id === reminder.id ? reminder : r));
  return reminders.length < MAX_REMINDERS ? [...reminders, reminder] : reminders;
}

export function reminderTime({ id, time }: Reminder, usual: { bedtime: number; wake: number }): number {
  const minutes = time ?? (id === 'windDown' ? usual.bedtime - WIND_DOWN_LEAD : usual.wake + MORNING_DELAY);
  return ((Math.round(minutes) % 1440) + 1440) % 1440;
}

const clock = (minutes: number) => ({ hour: Math.floor(minutes / 60), minute: minutes % 60 });

export function usualTimes(points: DailyDataPoint[]): { bedtime: number; wake: number } {
  const nights = points.filter(hasSleep).slice(-14);
  return {
    bedtime: median(nights.filter(p => p.bedtimeMinutes != null).map(p => p.bedtimeMinutes!)) ?? DEFAULT_BEDTIME,
    wake: median(nights.filter(p => p.wakeMinutes != null).map(p => p.wakeMinutes!)) ?? DEFAULT_WAKE,
  };
}

const WORDING: Record<string, { title: string; body: string }> = {
  windDown: { title: 'Time to wind down', body: 'Put the screens away and let the day go.' },
  caffeine: { title: 'Last call for caffeine', body: 'Any later and it can still be with you at bedtime.' },
};

// skipToday: today's score was already seen in the app or already sent
export function planReminders(
  reminders: Reminder[],
  usual: { bedtime: number; wake: number },
  now: Date,
  skipToday: boolean
): ReminderPlan {
  const daily: DailyReminder[] = reminders
    .filter(r => r.id !== 'morningScore')
    .map(r => ({ id: r.id, ...(WORDING[r.id] ?? { title: r.label, body: '' }), ...clock(reminderTime(r, usual)) }));

  const morning: DatedReminder[] = [];
  const score = reminders.find(r => r.id === 'morningScore');
  if (score) {
    const today = localDateKey(now);
    const { hour, minute } = clock(reminderTime(score, usual));
    for (let i = 0; i < MORNING_DAYS; i++) {
      if (i === 0 && skipToday) continue;
      const key = addDays(today, i);
      const date = parseLocalDate(key);
      date.setHours(hour, minute, 0, 0);
      if (date <= now) continue;
      morning.push({
        id: MORNING_PREFIX + key,
        title: 'Your Sleep Score is ready',
        body: 'See how you slept and what today calls for.',
        date,
      });
    }
  }
  return { daily, morning };
}

// A background update can arrive mid-night with half a night in it. Only send
// once the person is likely up for the day.
export function isNightFinished(
  night: { hours: number; wokeAt: string },
  usualWake: number,
  now: Date
): boolean {
  const minutesNow = now.getHours() * 60 + now.getMinutes();
  const awakeFor = (now.getTime() - new Date(night.wokeAt).getTime()) / 60000;
  return night.hours >= 3 && awakeFor >= 15 && minutesNow >= usualWake - 60;
}
