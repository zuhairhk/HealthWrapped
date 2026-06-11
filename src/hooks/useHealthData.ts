import { useCallback, useEffect, useRef, useState } from 'react';
import { AppSettings, WorkoutSample, YearlySummary } from '../types/health';
import { fetchWorkoutsForYear, fetchYearlySummary, requestHealthPermissions, IS_MOCK_MODE } from '../services/healthKitService';
import { getCachedSummary, getSettings, saveSummary, saveSettings, clearCache } from '../utils/storage';

interface State {
  summary: YearlySummary | null;
  workouts: WorkoutSample[];
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  settings: AppSettings | null;
}

export function useHealthData(year: number) {
  const [state, setState] = useState<State>({
    summary: null,
    workouts: [],
    loading: true,
    refreshing: false,
    error: null,
    settings: null,
  });
  const fetchedYears = useRef<Set<number>>(new Set());

  const loadSettings = useCallback(async () => {
    const s = await getSettings();
    setState(prev => ({ ...prev, settings: s }));
    return s;
  }, []);

  const load = useCallback(async (forceRefresh = false) => {
    setState(prev => ({ ...prev, loading: !forceRefresh, refreshing: forceRefresh, error: null }));
    try {
      let summary: YearlySummary | null = null;
      if (!forceRefresh && !IS_MOCK_MODE) {
        summary = await getCachedSummary(year);
      }
      if (!summary) {
        summary = await fetchYearlySummary(year);
        await saveSummary(summary);
      }
      const workouts = await fetchWorkoutsForYear(year);
      fetchedYears.current.add(year);
      setState(prev => ({ ...prev, summary, workouts, loading: false, refreshing: false }));
    } catch (e) {
      setState(prev => ({
        ...prev,
        loading: false,
        refreshing: false,
        error: 'Failed to load health data. Pull to refresh.',
      }));
    }
  }, [year]);

  useEffect(() => {
    // Clear stale cache from failed HealthKit attempts
    if (IS_MOCK_MODE) clearCache();
    loadSettings().then(() => load());
  }, [year]);

  const refresh = useCallback(() => load(true), [load]);

  const requestPermissions = useCallback(async () => {
    const status = await requestHealthPermissions();
    if (status === 'granted') {
      await saveSettings({ hasOnboarded: true });
      await load(true);
    }
    return status;
  }, [load]);

  return { ...state, refresh, requestPermissions, loadSettings };
}
