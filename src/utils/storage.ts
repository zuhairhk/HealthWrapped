import AsyncStorage from '@react-native-async-storage/async-storage';
import { AppSettings, YearlySummary } from '../types/health';
import { isYearlySummaryFresh } from './summaryCalculations';

const KEYS = {
  settings: 'app_settings',
  summary: (year: number) => `yearly_summary_v2_${year}`,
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

export async function clearCache(): Promise<void> {
  const keys = await AsyncStorage.getAllKeys();
  const summaryKeys = keys.filter(k => k.startsWith('yearly_summary_') || k.startsWith('recap_'));
  if (summaryKeys.length > 0) {
    await AsyncStorage.multiRemove(summaryKeys);
  }
}
