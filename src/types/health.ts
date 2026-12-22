export interface HealthSample {
  value: number;
  startDate: string;
  endDate: string;
  sourceName?: string;
}

export interface WorkoutSample {
  id: string;
  type: string;
  activityType: number;
  duration: number; // minutes
  distance?: number; // km
  calories?: number;
  startDate: string;
  endDate: string;
  sourceName?: string;
  averageHeartRate?: number;
  metadata?: Record<string, unknown>;
}

export interface SleepSample {
  value: number; // 0=inBed, 1=asleep, 2=awake, 3=core, 4=deep, 5=rem
  startDate: string;
  endDate: string;
}

export interface DailySummary {
  date: string;
  steps: number;
  distance: number; // km
  activeCalories: number;
  exerciseMinutes: number;
  flightsClimbed: number;
  restingHeartRate?: number;
  avgHeartRate?: number;
  sleepHours?: number;
}

export interface MonthlySummary {
  month: number; // 1-12
  year: number;
  totalSteps: number;
  avgDailySteps: number;
  totalDistance: number;
  totalCalories: number;
  totalExerciseMinutes: number;
  workoutCount: number;
  avgSleepHours: number;
  avgRestingHeartRate?: number;
}

export interface YearlySummary {
  year: number;
  totalSteps: number;
  avgDailySteps: number;
  totalDistance: number;
  totalActiveCalories: number;
  totalExerciseMinutes: number;
  totalWorkouts: number;
  totalFlightsClimbed: number;
  avgSleepHours: number;
  sleepConsistencyScore: number; // 0-100
  avgRestingHeartRate?: number;
  vo2Max?: number;
  bestStepDay: DayRecord;
  worstStepDay: DayRecord;
  longestSleep?: DayRecord;   // value = hours
  shortestSleep?: DayRecord;  // value = hours
  avgBedtimeMinutes?: number; // from local midnight, evening negative (10:50pm = -70)
  avgWakeMinutes?: number;    // from local midnight
  maxHeartRate?: number;      // peak bpm recorded this year
  fastestPace?: { minPerKm: number; date: string }; // best running pace
  longestWorkout: WorkoutSample | null;
  mostCaloriesWorkout: WorkoutSample | null;
  mostActiveMonth: number;
  workoutTypeBreakdown: WorkoutTypeBreakdown[];
  streaks: Streaks;
  personalRecords: PersonalRecords;
  monthlyData: MonthlySummary[];
}

export interface DayRecord {
  date: string;
  value: number;
}

export interface WorkoutTypeBreakdown {
  type: string;
  activityType: number;
  count: number;
  totalMinutes: number;
  totalCalories: number;
}

export interface Streaks {
  longestStepStreak: number;
  longestWorkoutStreak: number;
  currentStepStreak: number;
  currentWorkoutStreak: number;
}

export interface PersonalRecords {
  highestStepDay: DayRecord;
  longestWorkoutMinutes: number;
  highestCalorieDay: DayRecord;
  bestMonth: { month: number; steps: number };
}

export type HealthPermissionStatus = 'notDetermined' | 'granted' | 'denied';

export interface StepGoals {
  week: number;
  month: number;
  year: number;
}

export interface AppSettings {
  hasOnboarded: boolean;
  mockMode: boolean;
  selectedYear: number;
  lastRefreshed?: string;
  stepGoals: StepGoals;
  hiddenHabits: HabitId[];
  reminders: ReminderSettings;
}

export type HabitId = 'journal' | 'meditate' | 'noCaffeine' | 'noScreens';

export interface ReminderSettings {
  windDown: boolean;
  caffeine: boolean;
  morningScore: boolean;
}

export type RecapPeriod = 'week' | 'month' | 'year';

export interface DailyDataPoint {
  date: string; // YYYY-MM-DD
  steps: number;
  distanceKm: number;
  activeCalories: number;
  exerciseMinutes: number;
  avgHeartRate?: number;
  restingHR?: number;
  sleepHours?: number;
  napHours?: number;
  bedtimeMinutes?: number; // see SleepNight
  wakeMinutes?: number;
  awakeMinutes?: number;
  sleepScore?: number; // 0-100, see utils/sleepScore
  flights?: number;
  workouts?: number;
}

export interface Insight {
  id: string;
  text: string;
  icon: string; // Ionicons name
  tint?: string;
}

export interface PeriodSummary {
  period: RecapPeriod;
  startDate: Date;
  endDate: Date;
  label: string;
  dateRangeLabel: string;
  totalSteps: number;
  avgDailySteps: number;
  totalDistanceKm: number;
  totalActiveCalories: number;
  totalExerciseMinutes: number;
  totalWorkouts: number;
  totalFlights: number;
  avgSleepHours: number | null;
  sleepScore: number | null; // 0-100
  avgRestingHR: number | null;
  bestStepDay: { date: string; steps: number } | null;
  longestWorkout: WorkoutSample | null;
  insights: Insight[];
  stepsChangePercent: number | null;
  caloriesChangePercent: number | null;
  workoutsChangePercent: number | null;
}
