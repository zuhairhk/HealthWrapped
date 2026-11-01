import { DailySummary, MonthlySummary, WorkoutSample, YearlySummary } from '../types/health';
import { localDateKey, parseLocalDate } from '../utils/localDate';

const WORKOUT_TYPES: Record<number, string> = {
  37: 'Running',
  52: 'Walking',
  13: 'Cycling',
  20: 'HIIT',
  50: 'Strength Training',
  46: 'Swimming',
  58: 'Yoga',
  63: 'Other',
};

function randomBetween(min: number, max: number) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function generateDailyData(year: number): DailySummary[] {
  const days: DailySummary[] = [];
  const start = new Date(year, 0, 1);
  const end = new Date(year, 11, 31);
  let d = new Date(start);
  while (d <= end) {
    const isWeekend = d.getDay() === 0 || d.getDay() === 6;
    const steps = isWeekend ? randomBetween(4000, 18000) : randomBetween(6000, 14000);
    days.push({
      date: localDateKey(d),
      steps,
      distance: parseFloat((steps * 0.00075).toFixed(2)),
      activeCalories: randomBetween(200, 900),
      exerciseMinutes: randomBetween(0, 90),
      flightsClimbed: randomBetween(0, 20),
      restingHeartRate: randomBetween(52, 68),
      avgHeartRate: randomBetween(65, 95),
      sleepHours: parseFloat((randomBetween(55, 85) / 10).toFixed(1)),
    });
    d = new Date(d.getTime() + 86400000);
  }
  return days;
}

function generateWorkouts(year: number): WorkoutSample[] {
  const workouts: WorkoutSample[] = [];
  const typeKeys = [37, 52, 13, 20, 50, 58];
  for (let i = 0; i < 120; i++) {
    const month = randomBetween(0, 11);
    const day = randomBetween(1, 28);
    const start = new Date(year, month, day, 7, 0, 0);
    const activityType = typeKeys[randomBetween(0, typeKeys.length - 1)];
    const duration = randomBetween(20, 90);
    const isCardio = [37, 52, 13].includes(activityType);
    workouts.push({
      id: `workout-${i}`,
      type: WORKOUT_TYPES[activityType] ?? 'Other',
      activityType,
      duration,
      distance: isCardio ? parseFloat((duration * 0.15).toFixed(2)) : undefined,
      calories: randomBetween(150, 600),
      startDate: start.toISOString(),
      endDate: new Date(start.getTime() + duration * 60000).toISOString(),
      sourceName: 'Apple Watch',
      averageHeartRate: randomBetween(110, 165),
    });
  }
  return workouts.sort((a, b) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime());
}

export function generateMockYearlySummary(year: number): YearlySummary {
  const dailyData = generateDailyData(year);
  const workouts = generateWorkouts(year);

  const totalSteps = dailyData.reduce((s, d) => s + d.steps, 0);
  const totalDistance = dailyData.reduce((s, d) => s + d.distance, 0);
  const totalCalories = dailyData.reduce((s, d) => s + d.activeCalories, 0);
  const totalExerciseMinutes = dailyData.reduce((s, d) => s + d.exerciseMinutes, 0);

  const bestDay = dailyData.reduce((best, d) => (d.steps > best.steps ? d : best), dailyData[0]);
  const worstDay = dailyData.reduce((worst, d) => (d.steps < worst.steps ? d : worst), dailyData[0]);

  // Monthly summaries
  const monthlyData: MonthlySummary[] = Array.from({ length: 12 }, (_, i) => {
    const monthDays = dailyData.filter(d => parseLocalDate(d.date).getMonth() === i);
    const monthWorkouts = workouts.filter(w => new Date(w.startDate).getMonth() === i);
    const monthSteps = monthDays.reduce((s, d) => s + d.steps, 0);
    const totalSleep = monthDays.filter(d => d.sleepHours).reduce((s, d) => s + (d.sleepHours ?? 0), 0);
    const sleepCount = monthDays.filter(d => d.sleepHours).length;
    const hrDays = monthDays.filter(d => d.restingHeartRate);
    return {
      month: i + 1,
      year,
      totalSteps: monthSteps,
      avgDailySteps: Math.round(monthSteps / (monthDays.length || 1)),
      totalDistance: parseFloat(monthDays.reduce((s, d) => s + d.distance, 0).toFixed(1)),
      totalCalories: monthDays.reduce((s, d) => s + d.activeCalories, 0),
      totalExerciseMinutes: monthDays.reduce((s, d) => s + d.exerciseMinutes, 0),
      workoutCount: monthWorkouts.length,
      avgSleepHours: sleepCount > 0 ? parseFloat((totalSleep / sleepCount).toFixed(1)) : 0,
      avgRestingHeartRate: hrDays.length > 0
        ? Math.round(hrDays.reduce((s, d) => s + (d.restingHeartRate ?? 0), 0) / hrDays.length)
        : undefined,
    };
  });

  const mostActiveMonth = monthlyData.reduce((best, m) => (m.totalSteps > best.totalSteps ? m : best), monthlyData[0]);

  // Workout type breakdown
  const typeMap: Record<string, { count: number; totalMinutes: number; totalCalories: number; activityType: number }> = {};
  workouts.forEach(w => {
    if (!typeMap[w.type]) typeMap[w.type] = { count: 0, totalMinutes: 0, totalCalories: 0, activityType: w.activityType };
    typeMap[w.type].count++;
    typeMap[w.type].totalMinutes += w.duration;
    typeMap[w.type].totalCalories += w.calories ?? 0;
  });
  const workoutTypeBreakdown = Object.entries(typeMap).map(([type, data]) => ({
    type,
    activityType: data.activityType,
    count: data.count,
    totalMinutes: data.totalMinutes,
    totalCalories: data.totalCalories,
  })).sort((a, b) => b.count - a.count);

  const longestWorkout = workouts.reduce((best, w) => (w.duration > (best?.duration ?? 0) ? w : best), workouts[0] ?? null);
  const mostCaloriesWorkout = workouts.reduce((best, w) => ((w.calories ?? 0) > (best?.calories ?? 0) ? w : best), workouts[0] ?? null);

  // Streaks
  let longestStepStreak = 0, currentStepStreak = 0, tempStreak = 0;
  dailyData.forEach(d => {
    if (d.steps >= 10000) { tempStreak++; longestStepStreak = Math.max(longestStepStreak, tempStreak); }
    else { tempStreak = 0; }
  });
  const recentDays = [...dailyData].reverse();
  for (const d of recentDays) {
    if (d.steps >= 10000) currentStepStreak++;
    else break;
  }

  // Sleep variance for consistency
  const sleepDays = dailyData.filter(d => d.sleepHours);
  const avgSleep = sleepDays.reduce((s, d) => s + (d.sleepHours ?? 0), 0) / (sleepDays.length || 1);
  const variance = sleepDays.reduce((s, d) => s + Math.pow((d.sleepHours ?? 0) - avgSleep, 2), 0) / (sleepDays.length || 1);
  const sleepConsistencyScore = Math.max(0, Math.min(100, Math.round(100 - variance * 15)));

  const allHR = dailyData.filter(d => d.restingHeartRate);
  const avgRHR = allHR.length > 0
    ? Math.round(allHR.reduce((s, d) => s + (d.restingHeartRate ?? 0), 0) / allHR.length)
    : undefined;

  const highCalDay = dailyData.reduce((best, d) => (d.activeCalories > best.activeCalories ? d : best), dailyData[0]);

  return {
    year,
    totalSteps,
    avgDailySteps: Math.round(totalSteps / dailyData.length),
    totalDistance: parseFloat(totalDistance.toFixed(1)),
    totalActiveCalories: totalCalories,
    totalExerciseMinutes,
    totalWorkouts: workouts.length,
    totalFlightsClimbed: dailyData.reduce((s, d) => s + d.flightsClimbed, 0),
    longestSleep: { date: dailyData[10]?.date ?? '', value: 9.4 },
    shortestSleep: { date: dailyData[200]?.date ?? '', value: 4.2 },
    maxHeartRate: 184,
    fastestPace: { minPerKm: 5.3, date: workouts[0]?.startDate ?? '' },
    avgSleepHours: parseFloat(avgSleep.toFixed(1)),
    sleepConsistencyScore,
    avgRestingHeartRate: avgRHR,
    vo2Max: 42.5,
    bestStepDay: { date: bestDay.date, value: bestDay.steps },
    worstStepDay: { date: worstDay.date, value: worstDay.steps },
    longestWorkout,
    mostCaloriesWorkout,
    mostActiveMonth: mostActiveMonth.month,
    workoutTypeBreakdown,
    streaks: {
      longestStepStreak,
      longestWorkoutStreak: 14,
      currentStepStreak,
      currentWorkoutStreak: 5,
    },
    personalRecords: {
      highestStepDay: { date: bestDay.date, value: bestDay.steps },
      longestWorkoutMinutes: longestWorkout?.duration ?? 0,
      highestCalorieDay: { date: highCalDay.date, value: highCalDay.activeCalories },
      bestMonth: { month: mostActiveMonth.month, steps: mostActiveMonth.totalSteps },
    },
    monthlyData,
  };
}

export function generateMockWorkouts(year: number): WorkoutSample[] {
  return generateWorkouts(year);
}
