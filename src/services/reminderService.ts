import * as Notifications from 'expo-notifications';
import { AppState } from 'react-native';
import { SleepObserver } from '../../modules/sleep-observer';
import { fetchSlice } from '../hooks/DailyHistoryProvider';
import { DailyDataPoint, Reminder } from '../types/health';
import { addDays, localDateKey, parseLocalDate } from '../utils/localDate';
import { recoveryFor } from '../utils/recovery';
import { isNightFinished, MORNING_PREFIX, planReminders, usualTimes } from '../utils/reminders';
import { getMorningHandled, getSettings, setMorningHandled } from '../utils/storage';
import { canReadHealthData } from './healthKitService';

const { SchedulableTriggerInputTypes: Trigger, IosAuthorizationStatus: Status } = Notifications;

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false,
  }),
});

function allowed(p: Notifications.NotificationPermissionsStatus): boolean {
  return p.granted || p.ios?.status === Status.PROVISIONAL || p.ios?.status === Status.EPHEMERAL;
}

export async function requestReminderPermission(): Promise<boolean> {
  if (allowed(await Notifications.getPermissionsAsync())) return true;
  return allowed(await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowSound: true, allowBadge: false },
  }));
}

// Replaces everything scheduled with what the settings and usual times now call for
async function applyReminders(reminders: Reminder[], points: DailyDataPoint[]): Promise<void> {
  const now = new Date();
  const skipToday = (await getMorningHandled()) === localDateKey(now);
  const plan = planReminders(reminders, usualTimes(points), now, skipToday);
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (plan.daily.length + plan.morning.length === 0) return;
  if (!allowed(await Notifications.getPermissionsAsync())) return;
  for (const { id, title, body, hour, minute } of plan.daily) {
    await Notifications.scheduleNotificationAsync({
      identifier: id,
      content: { title, body },
      trigger: { type: Trigger.CALENDAR, hour, minute, repeats: true },
    });
  }
  for (const { id, title, body, date } of plan.morning) {
    await Notifications.scheduleNotificationAsync({
      identifier: id,
      content: { title, body },
      trigger: { type: Trigger.DATE, date },
    });
  }
}

// Runs one at a time: two overlapping passes could cancel each other's work
let queue: Promise<void> = Promise.resolve();
export function syncReminders(reminders: Reminder[], points: DailyDataPoint[], seenToday: boolean): Promise<void> {
  queue = queue.then(async () => {
    if (seenToday) await setMorningHandled(localDateKey(new Date()));
    await SleepObserver?.setEnabled(reminders.some(r => r.id === 'morningScore'));
    await applyReminders(reminders, points);
  }).catch(e => console.warn('[Reminders] sync failed:', e));
  return queue;
}

// iOS woke us because Apple Health has new sleep. Swap this morning's generic
// reminder for the real score, unless it has already gone out.
async function handleSleepUpdate(): Promise<void> {
  if (AppState.currentState === 'active') return;
  const { reminders } = await getSettings();
  const chosen = reminders.find(r => r.id === 'morningScore');
  if (!chosen || !canReadHealthData()) return;
  const now = new Date();
  const today = localDateKey(now);
  if ((await getMorningHandled()) === today) return;

  const slice = await fetchSlice(addDays(today, -30), today);
  const night = slice?.nights.get(today);
  const score = slice?.points.find(p => p.date === today)?.sleepScore;
  if (!slice || !night || score == null) return;

  const usual = usualTimes(slice.points.filter(p => p.date < today));
  if (!isNightFinished(night, usual.wake, now)) return;
  const generic = planReminders(reminders, usual, parseLocalDate(today), false)
    .morning.find(m => m.id === MORNING_PREFIX + today);
  if (!generic || generic.date <= now) return;

  await setMorningHandled(today);
  await Notifications.cancelScheduledNotificationAsync(generic.id);
  const recovery = recoveryFor(slice.points, today);
  await Notifications.scheduleNotificationAsync({
    identifier: `${generic.id}-score`,
    content: { title: `Sleep Score ${score}`, body: recovery ? `${recovery.label}. ${recovery.message}` : generic.body },
    // A time they picked is kept. Otherwise it goes out as soon as the night is in.
    trigger: chosen.time == null ? null : { type: Trigger.DATE, date: generic.date },
  });
}

// Called before React mounts, because a background launch never shows a screen
export function listenForSleepUpdates(): void {
  SleepObserver?.addListener('onSleepUpdate', () => {
    handleSleepUpdate()
      .catch(e => console.warn('[Reminders] sleep update failed:', e))
      .finally(() => { SleepObserver?.finish(); });
  });
}
