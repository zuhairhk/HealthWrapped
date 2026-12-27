import { useMemo } from 'react';
import { adviceFor } from '../utils/advice';
import { habitLinks } from '../utils/habits';
import { recoveryFor } from '../utils/recovery';
import { partsForDay } from '../utils/sleepScore';
import { useDailyHistory } from './DailyHistoryProvider';
import { useDailyLog } from './DailyLogProvider';

export function useLastNight() {
  const { points, nights, focusDay } = useDailyHistory();
  const { habits, nightLog, openDays } = useDailyLog();
  return useMemo(() => {
    const links = habitLinks(points, nightLog, openDays, habits);
    return {
      date: focusDay,
      night: points.find(p => p.date === focusDay),
      stages: nights[focusDay],
      parts: partsForDay(points, focusDay),
      recovery: recoveryFor(points, focusDay),
      advice: adviceFor(points, focusDay, links),
      links,
    };
  }, [points, nights, focusDay, habits, nightLog, openDays]);
}
