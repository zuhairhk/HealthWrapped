import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import { HabitId, ReminderSettings } from '../types/health';
import { HabitLog } from '../utils/habits';
import { deleteHabitHistory, getHabitLog, getSettings, recordOpenDay, saveHabits, saveSettings } from '../utils/storage';

// What the user tells Tempo, as opposed to what Apple Health does
interface LogContext {
  log: HabitLog;
  openDays: string[];
  hiddenHabits: HabitId[];
  reminders: ReminderSettings;
  ready: boolean;
  setHabits: (date: string, habits: HabitId[]) => void;
  setHabitHidden: (id: HabitId, hidden: boolean) => void;
  setReminder: (key: keyof ReminderSettings, on: boolean) => void;
  deleteHistory: () => Promise<void>;
}

const Context = createContext<LogContext | null>(null);

export function useDailyLog(): LogContext {
  const value = useContext(Context);
  if (!value) throw new Error('useDailyLog needs DailyLogProvider');
  return value;
}

export function DailyLogProvider({ children }: { children: React.ReactNode }) {
  const [log, setLog] = useState<HabitLog>({});
  const [openDays, setOpenDays] = useState<string[]>([]);
  const [hiddenHabits, setHidden] = useState<HabitId[]>([]);
  const [reminders, setReminders] = useState<ReminderSettings>({ windDown: false, caffeine: false, morningScore: false });
  const [ready, setReady] = useState(false);

  useEffect(() => {
    Promise.all([getHabitLog(), getSettings()]).then(([savedLog, settings]) => {
      setLog(savedLog);
      setHidden(settings.hiddenHabits);
      setReminders(settings.reminders);
      setReady(true);
    });
  }, []);

  // iOS can launch the app in the background for new sleep data. Only a visit counts.
  useEffect(() => {
    const visit = () => { recordOpenDay().then(setOpenDays); };
    if (AppState.currentState === 'active') visit();
    const sub = AppState.addEventListener('change', state => { if (state === 'active') visit(); });
    return () => sub.remove();
  }, []);

  const setHabits = useCallback((date: string, habits: HabitId[]) => {
    setLog(prev => ({ ...prev, [date]: habits }));
    saveHabits(date, habits);
  }, []);

  const setHabitHidden = useCallback((id: HabitId, hidden: boolean) => {
    setHidden(prev => {
      const next = hidden ? [...prev.filter(h => h !== id), id] : prev.filter(h => h !== id);
      saveSettings({ hiddenHabits: next });
      return next;
    });
  }, []);

  const setReminder = useCallback((key: keyof ReminderSettings, on: boolean) => {
    setReminders(prev => {
      const next = { ...prev, [key]: on };
      saveSettings({ reminders: next });
      return next;
    });
  }, []);

  const deleteHistory = useCallback(async () => {
    await deleteHabitHistory();
    setLog({});
    setOpenDays(await recordOpenDay());
  }, []);

  const value = useMemo(
    () => ({ log, openDays, hiddenHabits, reminders, ready, setHabits, setHabitHidden, setReminder, deleteHistory }),
    [log, openDays, hiddenHabits, reminders, ready, setHabits, setHabitHidden, setReminder, deleteHistory]
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
