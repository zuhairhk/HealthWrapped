import { MonthlySummary, WorkoutSample, YearlySummary } from '../types/health';

// Hand-tuned demo year for screen recordings (marketing video, store previews).
// Only reachable when SHOWCASE_MODE is on, which requires a dev build started
// with EXPO_PUBLIC_TEMPO_SHOWCASE=1. Every number is fixed so takes are repeatable.

const MONTH_STEPS = [213_900, 198_800, 217_000, 222_000, 244_900, 246_000, 257_300, 282_100, 234_000, 235_600, 204_000, 6_412];
const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 1];
const MONTH_WORKOUTS = [10, 10, 11, 12, 13, 12, 13, 15, 12, 12, 14, 1];
const MONTH_SLEEP = [6.1, 6.3, 6.0, 6.2, 6.3, 6.4, 6.5, 6.4, 6.1, 6.0, 6.1, 6.2];
const MONTH_RHR = [65, 65, 64, 64, 63, 62, 62, 61, 62, 63, 64, 64];

function workout(id: string, type: string, activityType: number, start: string, duration: number, calories: number, distance?: number): WorkoutSample {
  const startDate = new Date(start);
  return {
    id,
    type,
    activityType,
    duration,
    distance,
    calories,
    startDate: startDate.toISOString(),
    endDate: new Date(startDate.getTime() + duration * 60000).toISOString(),
    sourceName: 'Apple Watch',
    averageHeartRate: 148,
  };
}

export function generateShowcaseYearlySummary(year: number): YearlySummary {
  const monthlyData: MonthlySummary[] = MONTH_STEPS.map((steps, i) => ({
    month: i + 1,
    year,
    totalSteps: steps,
    avgDailySteps: Math.round(steps / MONTH_DAYS[i]),
    totalDistance: parseFloat((steps * 0.00078).toFixed(1)),
    totalCalories: Math.round(steps * 0.0497),
    totalExerciseMinutes: MONTH_WORKOUTS[i] * 62,
    workoutCount: MONTH_WORKOUTS[i],
    avgSleepHours: MONTH_SLEEP[i],
    avgRestingHeartRate: MONTH_RHR[i],
  }));

  const totalSteps = MONTH_STEPS.reduce((a, b) => a + b, 0);
  const days = MONTH_DAYS.reduce((a, b) => a + b, 0);
  const longestWorkout = workout('showcase-long', 'Strength Training', 50, `${year}-08-23T06:10:00`, 118, 640);

  return {
    year,
    totalSteps,
    avgDailySteps: Math.round(totalSteps / days),
    totalDistance: parseFloat((totalSteps * 0.00078).toFixed(1)),
    totalActiveCalories: 127_340,
    totalExerciseMinutes: 8_370,
    totalWorkouts: 135,
    totalFlightsClimbed: 1_180,
    avgSleepHours: 6.2,
    sleepConsistencyScore: 76,
    avgRestingHeartRate: 63,
    vo2Max: 39.8,
    bestStepDay: { date: `${year}-10-11`, value: 34_816 },
    worstStepDay: { date: `${year}-02-08`, value: 2_114 },
    longestSleep: { date: `${year}-06-13`, value: 9.1 },
    shortestSleep: { date: `${year}-03-12`, value: 2.1 },
    avgBedtimeMinutes: -70, // 10:50 PM
    avgWakeMinutes: 325,    // 5:25 AM
    maxHeartRate: 182,
    fastestPace: { minPerKm: 5 + 55 / 60, date: `${year}-09-20T08:00:00` }, // 5'55"
    longestWorkout,
    mostCaloriesWorkout: longestWorkout,
    mostActiveMonth: 8,
    workoutTypeBreakdown: [
      { type: 'Strength Training', activityType: 50, count: 86, totalMinutes: 5_246, totalCalories: 24_900 },
      { type: 'Running', activityType: 37, count: 21, totalMinutes: 672, totalCalories: 7_300 },
      { type: 'Walking', activityType: 52, count: 15, totalMinutes: 675, totalCalories: 3_400 },
      { type: 'Cycling', activityType: 13, count: 8, totalMinutes: 400, totalCalories: 3_100 },
      { type: 'HIIT', activityType: 20, count: 5, totalMinutes: 150, totalCalories: 1_600 },
    ],
    streaks: {
      longestStepStreak: 9,
      longestWorkoutStreak: 5,
      currentStepStreak: 0,
      currentWorkoutStreak: 1,
    },
    personalRecords: {
      highestStepDay: { date: `${year}-10-11`, value: 34_816 },
      longestWorkoutMinutes: longestWorkout.duration,
      highestCalorieDay: { date: `${year}-10-11`, value: 1_210 },
      bestMonth: { month: 8, steps: MONTH_STEPS[7] },
    },
    monthlyData,
  };
}
