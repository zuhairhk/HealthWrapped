import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { AppState } from 'react-native';
import { Reminder } from '../types/health';
import { ColourId } from '../utils/colours';
import { addHabit, forgetHabit, Habit, HabitKind, HabitLog, HabitStatus, removeHabit, restartHabits, setStatus, StatusLog } from '../utils/habits';
import { localDateKey } from '../utils/localDate';
import { saveReminder } from '../utils/reminders';
import { deleteHabitHistory, getDayLog, getHabits, getNightLog, getSettings, recordOpenDay, saveDayLog, saveHabits, saveNightLog, saveSettings } from '../utils/storage';

interface Colours { habits: ColourId; charts: ColourId }

// What the user tells Tempo, as opposed to what Apple Health does
interface LogContext {
  habits: Habit[]; // includes removed ones, which past days still need
  nightLog: HabitLog;
  dayLog: StatusLog;
  openDays: string[];
  reminders: Reminder[];
  colours: Colours;
  ready: boolean;
  tickNight: (id: string, date: string) => void;
  markDay: (id: string, date: string, status: HabitStatus | null) => void;
  add: (kind: HabitKind, label: string, date: string) => void;
  remove: (id: string, date: string) => void;
  keepReminder: (reminder: Reminder) => void; // adds it, or updates the one with its id
  removeReminder: (id: string) => void;
  setColour: (use: keyof Colours, colour: ColourId) => void;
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
  const [nightLog, setNightLog] = useState<HabitLog>({});
  const [dayLog, setDayLog] = useState<StatusLog>({});
  const [openDays, setOpenDays] = useState<string[]>([]);
  const [reminders, setReminders] = useState<Reminder[]>([]);
  const [colours, setColours] = useState<Colours>({ habits: 'green', charts: 'black' });
  const [ready, setReady] = useState(false);

  useEffect(() => {
    Promise.all([getHabits(), getDayLog(), getNightLog(), getSettings()]).then(([saved, day, night, settings]) => {
      setHabits(saved);
      setDayLog(day);
      setNightLog(night);
      setReminders(settings.reminders);
      setColours({ habits: settings.habitColour, charts: settings.chartColour });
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

  const tickNight = useCallback((id: string, date: string) => {
    setNightLog(prev => {
      const done = prev[date] ?? [];
      const next = { ...prev, [date]: done.includes(id) ? done.filter(h => h !== id) : [...done, id] };
      saveNightLog(next);
      return next;
    });
  }, []);

  const changeDayLog = useCallback((change: (log: StatusLog) => StatusLog) => {
    setDayLog(prev => {
      const next = change(prev);
      saveDayLog(next);
      return next;
    });
  }, []);

  const markDay = useCallback((id: string, date: string, status: HabitStatus | null) => {
    changeDayLog(prev => setStatus(prev, id, date, status));
  }, [changeDayLog]);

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
    changeDayLog(prev => forgetHabit(prev, id));
  }, [changeHabits, changeDayLog]);

  const changeReminders = useCallback((change: (reminders: Reminder[]) => Reminder[]) => {
    setReminders(prev => {
      const next = change(prev);
      saveSettings({ reminders: next });
      return next;
    });
  }, []);

  const keepReminder = useCallback((reminder: Reminder) => {
    changeReminders(prev => saveReminder(prev, reminder));
  }, [changeReminders]);

  const removeReminder = useCallback((id: string) => {
    changeReminders(prev => prev.filter(r => r.id !== id));
  }, [changeReminders]);

  const setColour = useCallback((use: keyof Colours, colour: ColourId) => {
    setColours(prev => ({ ...prev, [use]: colour }));
    saveSettings(use === 'habits' ? { habitColour: colour } : { chartColour: colour });
  }, []);

  const deleteHistory = useCallback(async () => {
    await deleteHabitHistory();
    setDayLog({});
    setNightLog({});
    changeHabits(prev => restartHabits(prev, localDateKey(new Date())));
    setOpenDays(await recordOpenDay());
  }, [changeHabits]);

  const value = useMemo(
    () => ({ habits, nightLog, dayLog, openDays, reminders, colours, ready, tickNight, markDay, add, remove, keepReminder, removeReminder, setColour, deleteHistory }),
    [habits, nightLog, dayLog, openDays, reminders, colours, ready, tickNight, markDay, add, remove, keepReminder, removeReminder, setColour, deleteHistory]
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
