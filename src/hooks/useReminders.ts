import * as Notifications from 'expo-notifications';
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { syncReminders } from '../services/reminderService';
import { useDailyHistory } from './DailyHistoryProvider';
import { useDailyLog } from './DailyLogProvider';

export function useReminders(onOpen: (tab: 'home' | 'sleep') => void) {
  const { points, today, loading } = useDailyHistory();
  const { reminders, ready } = useDailyLog();

  const [active, setActive] = useState(AppState.currentState === 'active');

  useEffect(() => {
    const sub = AppState.addEventListener('change', state => setActive(state === 'active'));
    return () => sub.remove();
  }, []);

  useEffect(() => {
    // A background launch has no screen, so nobody has seen the score yet
    if (loading || !ready || !active) return;
    const seenToday = points.some(p => p.date === today && p.sleepScore != null);
    syncReminders(reminders, points, seenToday);
  }, [points, today, loading, reminders, ready, active]);

  useEffect(() => {
    const open = (response: Notifications.NotificationResponse | null) => {
      if (!response) return;
      onOpen(response.notification.request.identifier.startsWith('morning-') ? 'home' : 'sleep');
      Notifications.clearLastNotificationResponse();
    };
    open(Notifications.getLastNotificationResponse());
    const sub = Notifications.addNotificationResponseReceivedListener(open);
    return () => sub.remove();
  }, [onOpen]);
}
