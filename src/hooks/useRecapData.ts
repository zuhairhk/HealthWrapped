import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';
import { PeriodSummary, RecapPeriod } from '../types/health';
import { fetchDailyDataPoints } from '../services/healthKitService';
import { getDateRangeForPeriod, getPreviousDateRange } from '../utils/dateRanges';
import { buildDailyPoints, filterToRange, calculatePeriodSummary } from '../utils/periodSummary';
import { localDateKey } from '../utils/localDate';
import { dedupeWorkouts } from '../utils/workouts';

interface State {
  periodSummary: PeriodSummary | null;
  loading: boolean;
  refreshing: boolean;
  error: string | null;
}

// v2: bump when PeriodSummary shape changes so stale caches are ignored
function cacheKey(period: RecapPeriod, year: number, dateStr: string): string {
  return `recap_v3_${period}_${year}_${dateStr}`;
}

export function useRecapData(period: RecapPeriod, year: number) {
  const [state, setState] = useState<State>({
    periodSummary: null,
    loading: true,
    refreshing: false,
    error: null,
  });

  const load = useCallback(async (forceRefresh = false) => {
    setState(prev => ({
      ...prev,
      loading: !forceRefresh,
      refreshing: forceRefresh,
      error: null,
    }));

    try {
      const range = getDateRangeForPeriod(period, year);
      const todayStr = localDateKey(new Date());
      const key = cacheKey(period, year, todayStr);

      // Try cache first (unless force-refreshing). 15-minute TTL since
      // today's data changes constantly.
      const CACHE_TTL_MS = 15 * 60 * 1000;
      if (!forceRefresh) {
        try {
          const cached = await AsyncStorage.getItem(key);
          if (cached) {
            const { cachedAt, summary: parsed } = JSON.parse(cached) as {
              cachedAt: number;
              summary: PeriodSummary;
            };
            if (Date.now() - cachedAt < CACHE_TTL_MS) {
              // Restore Date objects
              parsed.startDate = new Date(parsed.startDate);
              parsed.endDate = new Date(parsed.endDate);
              setState({ periodSummary: parsed, loading: false, refreshing: false, error: null });
              return;
            }
          }
        } catch {
          // ignore cache errors
        }
      }

      const prevRange = getPreviousDateRange(period, range);

      // Fetch enough data to cover both current and previous range
      const fetchStart = new Date(prevRange.start);
      fetchStart.setDate(fetchStart.getDate() - 1);
      const fetchEnd = range.end;

      const raw = await fetchDailyDataPoints(fetchStart, fetchEnd);

      const allPoints = buildDailyPoints(
        raw.steps,
        raw.distance,
        raw.calories,
        raw.exercise,
        raw.heartRate,
        raw.restingHR,
        raw.sleep
      );

      const currentPoints = filterToRange(allPoints, range.start, range.end);
      const prevPoints = filterToRange(allPoints, prevRange.start, prevRange.end);

      // Filter workouts to current and prev ranges
      const rangeStartStr = range.start.toISOString();
      const rangeEndStr = range.end.toISOString();
      const prevStartStr = prevRange.start.toISOString();
      const prevEndStr = prevRange.end.toISOString();

      const allWorkouts = dedupeWorkouts(raw.workouts);
      const currentWorkouts = allWorkouts.filter(
        w => w.startDate >= rangeStartStr && w.startDate <= rangeEndStr
      );
      const prevWorkouts = allWorkouts.filter(
        w => w.startDate >= prevStartStr && w.startDate <= prevEndStr
      );

      const rangeStartDay = localDateKey(range.start);
      const rangeEndDay = localDateKey(range.end);
      const totalFlights = raw.flights
        .filter(f => f.date >= rangeStartDay && f.date <= rangeEndDay)
        .reduce((sum, f) => sum + f.value, 0);

      const summary = calculatePeriodSummary(
        currentPoints,
        prevPoints,
        currentWorkouts,
        prevWorkouts,
        period,
        range,
        raw.vo2Max,
        totalFlights
      );

      // Cache (serialize — dates become strings in JSON)
      try {
        await AsyncStorage.setItem(key, JSON.stringify({ cachedAt: Date.now(), summary }));
      } catch {
        // ignore
      }

      setState({ periodSummary: summary, loading: false, refreshing: false, error: null });
    } catch (e) {
      setState(prev => ({
        ...prev,
        loading: false,
        refreshing: false,
        error: 'Failed to load health data. Pull to refresh.',
      }));
    }
  }, [period, year]);

  useEffect(() => {
    load(false);
  }, [load]);

  const refresh = useCallback(() => load(true), [load]);

  return { ...state, refresh };
}
