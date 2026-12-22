import { useEffect, useMemo } from 'react';
import { PeriodSummary, RecapPeriod } from '../types/health';
import { getDateRangeForPeriod, getPreviousDateRange } from '../utils/dateRanges';
import { localDateKey } from '../utils/localDate';
import { calculatePeriodSummary, filterToRange } from '../utils/periodSummary';
import { useDailyHistory } from './DailyHistoryProvider';

export function useRecapData(period: RecapPeriod, year: number): PeriodSummary {
  const { points, workouts, today, loadBackTo } = useDailyHistory();

  const ranges = useMemo(() => {
    const range = getDateRangeForPeriod(period, year);
    return { range, prev: getPreviousDateRange(period, range) };
    // `today` moves the week and month ranges on at midnight
  }, [period, year, today]);

  useEffect(() => {
    loadBackTo(localDateKey(ranges.prev.start));
  }, [ranges, loadBackTo]);

  return useMemo(() => {
    const { range, prev } = ranges;
    const inRange = (start: Date, end: Date) =>
      workouts.filter(w => { const t = new Date(w.startDate); return t >= start && t <= end; });
    const current = filterToRange(points, range.start, range.end);
    return calculatePeriodSummary(
      current,
      filterToRange(points, prev.start, prev.end),
      inRange(range.start, range.end),
      inRange(prev.start, prev.end),
      period,
      range,
      current.reduce((sum, p) => sum + (p.flights ?? 0), 0)
    );
  }, [ranges, points, workouts, period]);
}
