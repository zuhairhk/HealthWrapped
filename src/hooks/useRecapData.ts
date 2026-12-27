import { useEffect, useMemo } from 'react';
import { PeriodSummary, RecapPeriod } from '../types/health';
import { getDateRangeForPeriod, getPreviousDateRange } from '../utils/dateRanges';
import { localDateKey } from '../utils/localDate';
import { calculatePeriodSummary, filterToRange } from '../utils/periodSummary';
import { useDailyHistory } from './DailyHistoryProvider';

export function useRecapData(period: RecapPeriod, back: number): PeriodSummary {
  const { points, workouts, today, loadBackTo } = useDailyHistory();

  const ranges = useMemo(() => {
    const range = getDateRangeForPeriod(period, back);
    return { range, prev: getPreviousDateRange(period, range) };
    // `today` moves the week and month ranges on at midnight
  }, [period, back, today]);

  useEffect(() => {
    loadBackTo(localDateKey(ranges.prev.start));
  }, [ranges, loadBackTo]);

  return useMemo(() => {
    const { range, prev } = ranges;
    return calculatePeriodSummary(
      filterToRange(points, range.start, range.end),
      filterToRange(points, prev.start, prev.end),
      workouts.filter(w => { const t = new Date(w.startDate); return t >= range.start && t <= range.end; }),
      period,
      range
    );
  }, [ranges, points, workouts, period]);
}
