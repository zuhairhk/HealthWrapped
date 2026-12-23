import { useMemo } from 'react';
import { adviceFor } from '../utils/advice';
import { habitLinks } from '../utils/habits';
import { recoveryFor } from '../utils/recovery';
import { partsForDay } from '../utils/sleepScore';
import { useDailyHistory } from './DailyHistoryProvider';
import { useDailyLog } from './DailyLogProvider';

// Home and Sleep both describe the same night, so they read it from one place
export function useLastNight() {
  const { points, nights, focusDay } = useDailyHistory();
  const { log, openDays, hiddenHabits } = useDailyLog();
  return useMemo(() => {
    const links = habitLinks(points, log, openDays, hiddenHabits);
    return {
      date: focusDay,
      night: points.find(p => p.date === focusDay),
      stages: nights[focusDay],
      parts: partsForDay(points, focusDay),
      recovery: recoveryFor(points, focusDay),
      advice: adviceFor(points, focusDay, links),
      links,
    };
  }, [points, nights, focusDay, log, openDays, hiddenHabits]);
}
