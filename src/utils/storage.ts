import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppSettings, YearlySummary } from '../types/health';
import { Habit, HabitLog, StatusLog, starterHabits, statusesFromTicks } from './habits';
import { localDateKey } from './localDate';
import { readReminders } from './reminders';
import { isYearlySummaryFresh } from './summaryCalculations';

const KEYS = {
  settings: 'app_settings',
  summary: (year: number) => `yearly_summary_v4_${year}`, // v4: nights no longer include naps
  history: 'recap_history_v1',
  habits: 'habits',
  nightLog: 'habit_log',
  dayLog: 'habit_status',
  dayTicks: 'habit_log_day', // daily habits before Partial and Missed
  openDays: 'open_days',
  morningHandled: 'morning_handled',
};

export const DEFAULT_STEP_GOALS = {
  week: 70000,
  month: 300000,
  year: 3650000,
};

const DEFAULT_SETTINGS: AppSettings = {
  hasOnboarded: false,
  mockMode: true,
  selectedYear: new Date().getFullYear(),
  stepGoals: DEFAULT_STEP_GOALS,
  reminders: [],
  habitColour: 'green',
  chartColour: 'black',
};

export async function getSettings(): Promise<AppSettings> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.settings);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      stepGoals: { ...DEFAULT_STEP_GOALS, ...(parsed.stepGoals ?? {}) },
      reminders: readReminders(parsed.reminders),
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(settings: Partial<AppSettings>): Promise<void> {
  const current = await getSettings();
  await AsyncStorage.setItem(KEYS.settings, JSON.stringify({ ...current, ...settings }));
}

export async function getCachedSummary(year: number): Promise<YearlySummary | null> {
  try {
    const raw = await AsyncStorage.getItem(KEYS.summary(year));
    if (!raw) return null;
    const { cachedAt, summary } = JSON.parse(raw) as { cachedAt: number; summary: YearlySummary };
    return isYearlySummaryFresh(year, cachedAt, Date.now()) ? summary : null;
  } catch {
    return null;
  }
}

export async function saveSummary(summary: YearlySummary): Promise<void> {
  await AsyncStorage.setItem(KEYS.summary(summary.year), JSON.stringify({ cachedAt: Date.now(), summary }));
}

async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export const readHistoryCache = <T>() => readJson<T | null>(KEYS.history, null);
export const saveHistoryCache = (value: unknown) => AsyncStorage.setItem(KEYS.history, JSON.stringify(value));

export async function getHabits(): Promise<Habit[]> {
  const saved = await readJson<Habit[] | null>(KEYS.habits, null);
  if (saved) return saved;
  const { hiddenHabits } = await readJson<{ hiddenHabits?: string[] }>(KEYS.settings, {});
  return starterHabits(hiddenHabits);
}
export const saveHabits = (habits: Habit[]) => AsyncStorage.setItem(KEYS.habits, JSON.stringify(habits));

export const getNightLog = () => readJson<HabitLog>(KEYS.nightLog, {});
export const saveNightLog = (log: HabitLog) => AsyncStorage.setItem(KEYS.nightLog, JSON.stringify(log));

export const getDayLog = async (): Promise<StatusLog> =>
  (await readJson<StatusLog | null>(KEYS.dayLog, null)) ?? statusesFromTicks(await readJson<HabitLog>(KEYS.dayTicks, {}));
export const saveDayLog = (log: StatusLog) => AsyncStorage.setItem(KEYS.dayLog, JSON.stringify(log));

export async function recordOpenDay(): Promise<string[]> {
  const today = localDateKey(new Date());
  const days = await readJson<string[]>(KEYS.openDays, []);
  if (days.includes(today)) return days;
  const next = [...days, today];
  await AsyncStorage.setItem(KEYS.openDays, JSON.stringify(next));
  return next;
}

// The last day whose morning score was already seen in the app or sent
export const getMorningHandled = () => readJson<string | null>(KEYS.morningHandled, null);
export const setMorningHandled = (date: string) => AsyncStorage.setItem(KEYS.morningHandled, JSON.stringify(date));

export async function deleteHabitHistory(): Promise<void> {
  await AsyncStorage.multiRemove([KEYS.nightLog, KEYS.dayLog, KEYS.dayTicks, KEYS.openDays]);
}

// Habits and check-ins can't be rebuilt from Apple Health, so they stay
export async function clearCache(): Promise<void> {
  const keys = await AsyncStorage.getAllKeys();
  const summaryKeys = keys.filter(k => k.startsWith('yearly_summary_') || k.startsWith('recap_'));
  if (summaryKeys.length > 0) {
    await AsyncStorage.multiRemove(summaryKeys);
  }
}
