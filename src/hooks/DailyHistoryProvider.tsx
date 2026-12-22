import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { DailyDataPoint, WorkoutSample } from '../types/health';
import { DailyDataResult, fetchDailyDataPoints, fetchFirstDataDate, IS_MOCK_MODE } from '../services/healthKitService';
import { addDays, localDateKey, parseLocalDate } from '../utils/localDate';
import { buildDailyPoints } from '../utils/periodSummary';
import { buildSleepNights, SleepNight } from '../utils/sleep';
import { hasSleep, withSleepScores } from '../utils/sleepScore';
import { readHistoryCache, saveHistoryCache } from '../utils/storage';
import { dedupeWorkouts } from '../utils/workouts';

const FIRST_LOAD_DAYS = 400;
const REFRESH_DAYS = 30;
const CHUNK_DAYS = 365;
const STALE_MS = 5 * 60 * 1000;

interface History {
  points: DailyDataPoint[];
  workouts: WorkoutSample[];
  from: string; // first day loaded
  syncedAt: number;
  nights: Record<string, SleepNight>; // last few nights with their stages
}

interface HistoryContext {
  points: DailyDataPoint[];
  workouts: WorkoutSample[];
  nights: Record<string, SleepNight>;
  today: string;
  focusDay: string; // the morning "last night" refers to
  loadedFrom: string;
  loading: boolean;
  refreshing: boolean;
  loadingOlder: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  loadBackTo: (date: string | 'all') => Promise<void>;
}

const Context = createContext<HistoryContext | null>(null);

export function useDailyHistory(): HistoryContext {
  const value = useContext(Context);
  if (!value) throw new Error('useDailyHistory needs DailyHistoryProvider');
  return value;
}

export interface HistorySlice {
  points: DailyDataPoint[];
  workouts: WorkoutSample[];
  nights: Map<string, SleepNight>;
}

const isEmpty = (raw: DailyDataResult) =>
  raw.steps.length + raw.sleep.length + raw.calories.length + raw.workouts.length === 0;

export async function fetchSlice(from: string, to: string): Promise<HistorySlice | null> {
  // The night into the first day starts the evening before
  const start = parseLocalDate(addDays(from, -1));
  const end = parseLocalDate(addDays(to, 1));
  end.setMilliseconds(-1);
  const raw = await fetchDailyDataPoints(start, end);
  if (isEmpty(raw)) return null;
  const inRange = (date: string) => date >= from && date <= to;
  const workouts = dedupeWorkouts(raw.workouts).filter(w => inRange(localDateKey(new Date(w.startDate))));
  const points = buildDailyPoints(
    raw.steps, raw.distance, raw.calories, raw.exercise, raw.heartRate, raw.restingHR, raw.sleep, raw.flights, workouts
  ).filter(p => inRange(p.date));
  const nights = new Map([...buildSleepNights(raw.sleep)].filter(([date]) => inRange(date)));
  return { points, workouts, nights };
}

function merge(old: History | null, slice: HistorySlice, from: string, to: string): History {
  const outside = (date: string) => date < from || date > to;
  const workoutDay = (w: WorkoutSample) => localDateKey(new Date(w.startDate));
  const points = [...(old?.points ?? []).filter(p => outside(p.date)), ...slice.points]
    .sort((a, b) => a.date.localeCompare(b.date));
  const keepNightsFrom = addDays(localDateKey(new Date()), -7);
  const nights = Object.fromEntries(
    [...Object.entries(old?.nights ?? {}).filter(([d]) => outside(d)), ...slice.nights]
      .filter(([d]) => d >= keepNightsFrom)
  );
  return {
    // Rescored as a whole: a slice alone lacks the nights that set the usual bedtime
    points: withSleepScores(points),
    workouts: [...(old?.workouts ?? []).filter(w => outside(workoutDay(w))), ...slice.workouts]
      .sort((a, b) => b.startDate.localeCompare(a.startDate)),
    nights,
    from: old && old.from < from ? old.from : from,
    syncedAt: old?.syncedAt ?? 0,
  };
}

export function DailyHistoryProvider({ children }: { children: React.ReactNode }) {
  const [history, setHistory] = useState<History | null>(null);
  const [today, setToday] = useState(localDateKey(new Date()));
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const current = useRef<History | null>(null);
  const waitingGoal = useRef<string | 'all' | null>(null); // asked for before the first load
  const queue = useRef<Promise<void>>(Promise.resolve());

  // One load at a time, or two merges could each drop the other's days
  const enqueue = useCallback((job: () => Promise<void>) => {
    const next = queue.current.then(job, job);
    queue.current = next.catch(() => {});
    return next;
  }, []);

  const commit = useCallback(async (next: History) => {
    current.current = next;
    setHistory(next);
    if (!IS_MOCK_MODE) await saveHistoryCache(next).catch(() => {});
  }, []);

  const sync = useCallback(() => enqueue(async () => {
    const now = localDateKey(new Date());
    setToday(now);
    const old = current.current;
    const lastSync = old?.syncedAt ? localDateKey(new Date(old.syncedAt)) : null;
    // Reach back past the last sync, so a month away leaves no hole
    const from = lastSync ? addDays(lastSync, -REFRESH_DAYS) : addDays(now, 1 - FIRST_LOAD_DAYS);
    try {
      const slice = await fetchSlice(from, now);
      setError(null);
      // Nothing at all, where there was data before, means the read failed
      if (!slice && old && old.points.length > 0) return;
      const next = merge(old, slice ?? { points: [], workouts: [], nights: new Map() }, from, now);
      // Still empty: keep trying the full range instead of only recent days
      await commit({ ...next, syncedAt: slice ? Date.now() : 0 });
    } catch (e) {
      console.warn('[History] sync failed:', e);
      if (!old) setError('Could not load your health data.');
    }
  }), [commit, enqueue]);

  const loadBackTo = useCallback((target: string | 'all') => enqueue(async () => {
    if (!current.current) {
      waitingGoal.current = target;
      return;
    }
    let goal = target;
    if (goal === 'all') {
      const first = await fetchFirstDataDate();
      if (!first) return;
      goal = localDateKey(first);
    }
    if (goal >= current.current.from) return;
    setLoadingOlder(true);
    try {
      while (current.current.from > goal) {
        const to = addDays(current.current.from, -1);
        const from = [addDays(to, 1 - CHUNK_DAYS), goal].sort()[1];
        const slice = await fetchSlice(from, to);
        await commit(merge(current.current, slice ?? { points: [], workouts: [], nights: new Map() }, from, to));
      }
    } catch (e) {
      console.warn('[History] older load failed:', e);
    } finally {
      setLoadingOlder(false);
    }
  }), [commit, enqueue]);

  useEffect(() => {
    (async () => {
      const cached = IS_MOCK_MODE ? null : await readHistoryCache<History>();
      if (cached) {
        current.current = cached;
        setHistory(cached);
        setLoading(false);
      }
      await sync();
      setLoading(false);
      if (waitingGoal.current) loadBackTo(waitingGoal.current);
    })();
  }, [sync, loadBackTo]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', state => {
      if (state !== 'active') return;
      const now = localDateKey(new Date());
      const stale = Date.now() - (current.current?.syncedAt ?? 0) > STALE_MS;
      if (stale || now !== today) sync();
    });
    return () => sub.remove();
  }, [sync, today]);

  const refresh = useCallback(async () => {
    setRefreshing(true);
    await sync();
    setRefreshing(false);
  }, [sync]);

  const value = useMemo<HistoryContext>(() => {
    const points = history?.points ?? [];
    const slept = points.some(p => p.date === today && hasSleep(p));
    // Just after midnight, "last night" is still the one you woke up from
    const beforeBed = !slept && new Date().getHours() < 4;
    return {
      points,
      workouts: history?.workouts ?? [],
      nights: history?.nights ?? {},
      today,
      focusDay: beforeBed ? addDays(today, -1) : today,
      loadedFrom: history?.from ?? today,
      loading,
      refreshing,
      loadingOlder,
      error,
      refresh,
      loadBackTo,
    };
  }, [history, today, loading, refreshing, loadingOlder, error, refresh, loadBackTo]);

  return <Context.Provider value={value}>{children}</Context.Provider>;
}
