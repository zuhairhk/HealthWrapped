import { DailyDataPoint, ReminderSettings } from '../types/health';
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

const clock = (minutes: number) => {
  const m = ((Math.round(minutes) % 1440) + 1440) % 1440;
  return { hour: Math.floor(m / 60), minute: m % 60 };
};

export function usualTimes(points: DailyDataPoint[]): { bedtime: number; wake: number } {
  const nights = points.filter(hasSleep).slice(-14);
  return {
    bedtime: median(nights.filter(p => p.bedtimeMinutes != null).map(p => p.bedtimeMinutes!)) ?? DEFAULT_BEDTIME,
    wake: median(nights.filter(p => p.wakeMinutes != null).map(p => p.wakeMinutes!)) ?? DEFAULT_WAKE,
  };
}

// skipToday: today's score was already seen in the app or already sent
export function planReminders(
  settings: ReminderSettings,
  usual: { bedtime: number; wake: number },
  now: Date,
  skipToday: boolean
): ReminderPlan {
  const daily: DailyReminder[] = [];
  if (settings.windDown) {
    daily.push({
      id: 'wind-down',
      title: 'Time to wind down',
      body: `Bed in about ${WIND_DOWN_LEAD} minutes. Put the screens away and let the day go.`,
      ...clock(usual.bedtime - WIND_DOWN_LEAD),
    });
  }
  if (settings.caffeine) {
    daily.push({
      id: 'caffeine',
      title: 'Last call for caffeine',
      body: 'Stopping at noon gives you a better chance of falling asleep on time.',
      hour: 11,
      minute: 45,
    });
  }

  const morning: DatedReminder[] = [];
  if (settings.morningScore) {
    const today = localDateKey(now);
    const { hour, minute } = clock(usual.wake + MORNING_DELAY);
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
