import { WorkoutSample } from '../types/health';

// Hevy + Strava can both write the same session. Drop a workout if another
// one starts within 3 minutes with similar duration — prefer the one with a
// specific type over 'Other'.
export function dedupeWorkouts(workouts: WorkoutSample[]): WorkoutSample[] {
  const sorted = [...workouts].sort((a, b) =>
    new Date(b.startDate).getTime() - new Date(a.startDate).getTime()
  );
  const kept: WorkoutSample[] = [];
  for (const w of sorted) {
    const wStart = new Date(w.startDate).getTime();
    const dup = kept.find(k => {
      const kStart = new Date(k.startDate).getTime();
      return Math.abs(kStart - wStart) < 3 * 60 * 1000 &&
        Math.abs(k.duration - w.duration) <= 3;
    });
    if (!dup) {
      kept.push(w);
    } else if (dup.type === 'Other' && w.type !== 'Other') {
      kept[kept.indexOf(dup)] = w; // prefer the named version
    }
  }
  return kept;
}
