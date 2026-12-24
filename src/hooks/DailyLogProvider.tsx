import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import { ReminderSettings } from '../types/health';
import { addHabit, Habit, HabitKind, HabitLog, removeHabit, restartHabits } from '../utils/habits';
import { localDateKey } from '../utils/localDate';
import { deleteHabitHistory, getHabitLog, getHabits, getSettings, recordOpenDay, saveHabitLog, saveHabits, saveSettings } from '../utils/storage';

type Logs = Record<HabitKind, HabitLog>;

// What the user tells Tempo, as opposed to what Apple Health does
interface LogContext {
  habits: Habit[]; // includes removed ones, which past days still need
  logs: Logs;
  openDays: string[];
  reminders: ReminderSettings;
  ready: boolean;
  toggle: (habit: Habit, date: string) => void;
  add: (kind: HabitKind, label: string, date: string) => void;
  remove: (id: string, date: string) => void;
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
  const [habits, setHabits] = useState<Habit[]>([]);
  const [logs, setLogs] = useState<Logs>({ day: {}, night: {} });
  const [openDays, setOpenDays] = useState<string[]>([]);
  const [reminders, setReminders] = useState<ReminderSettings>({ windDown: false, caffeine: false, morningScore: false });
  const [ready, setReady] = useState(false);

  useEffect(() => {
    Promise.all([getHabits(), getHabitLog('day'), getHabitLog('night'), getSettings()]).then(([saved, day, night, settings]) => {
      setHabits(saved);
      setLogs({ day, night });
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

  const toggle = useCallback(({ id, kind }: Habit, date: string) => {
    setLogs(prev => {
      const done = prev[kind][date] ?? [];
      const log = { ...prev[kind], [date]: done.includes(id) ? done.filter(h => h !== id) : [...done, id] };
      saveHabitLog(kind, log);
      return { ...prev, [kind]: log };
    });
  }, []);

  const changeHabits = useCallback((change: (habits: Habit[]) => Habit[]) => {
    setHabits(prev => {
      const next = change(prev);
      saveHabits(next);
      return next;
    });
  }, []);

  const add = useCallback((kind: HabitKind, label: string, date: string) => {
    const id = `habit-${Date.now()}`;
    changeHabits(prev => addHabit(prev, kind, label, date, id));
  }, [changeHabits]);

  const remove = useCallback((id: string, date: string) => {
    changeHabits(prev => removeHabit(prev, id, date));
  }, [changeHabits]);

  const setReminder = useCallback((key: keyof ReminderSettings, on: boolean) => {
    setReminders(prev => {
      const next = { ...prev, [key]: on };
      saveSettings({ reminders: next });
      return next;
    });
  }, []);

  const deleteHistory = useCallback(async () => {
    await deleteHabitHistory();
    setLogs({ day: {}, night: {} });
    changeHabits(prev => restartHabits(prev, localDateKey(new Date())));
    setOpenDays(await recordOpenDay());
  }, [changeHabits]);

  const value = useMemo(
    () => ({ habits, logs, openDays, reminders, ready, toggle, add, remove, setReminder, deleteHistory }),
    [habits, logs, openDays, reminders, ready, toggle, add, remove, setReminder, deleteHistory]
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
