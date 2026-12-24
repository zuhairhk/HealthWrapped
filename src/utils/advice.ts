import { DailyDataPoint } from '../types/health';
import { describeHabit, HabitLink } from './habits';
import { LessonId } from './lessons';
import { addDays, dayNumber } from './localDate';
import { HIGH_SCORE, clockDistance, hasSleep, usualBedtime } from './sleepScore';
import { sleepDebt } from './recovery';
import { formatClockMinutes } from './summaryCalculations';

export interface Advice {
  id: string;
  icon: string;
  title: string;
  text: string;
  lesson?: LessonId; // the science behind it, unless it's about the user's own habit
}

const GENERAL: Advice[] = [
  { id: 'light', icon: 'sunny-outline', title: 'Get outside early', text: 'Daylight in the first hour after waking helps set your body clock for tonight.', lesson: 'daylight' },
  { id: 'cool', icon: 'snow-outline', title: 'Keep the room cool', text: 'A cool, dark, quiet room makes it easier to stay asleep.', lesson: 'interruptions' },
  { id: 'same-time', icon: 'alarm-outline', title: 'Keep one wake time', text: 'Getting up at the same time every day, weekends too, makes falling asleep easier.', lesson: 'regularity' },
];

const roundTo5 = (n: number) => Math.round(n / 5) * 5;

// One item a day. Everything that applies takes turns, so the same problem
// doesn't repeat word for word every morning.
export function adviceFor(points: DailyDataPoint[], date: string, links: HabitLink[]): Advice {
  const found: Advice[] = [];
  const last = points.find(p => p.date === date && hasSleep(p));
  const usual = usualBedtime(points, date);
  const debt = sleepDebt(points, date);

  if (debt != null && debt >= 5) {
    const target = usual != null ? roundTo5(usual - 30) : null;
    const alreadyEarly = target != null && last?.bedtimeMinutes != null && last.bedtimeMinutes <= target;
    found.push({
      id: 'debt', icon: 'battery-half-outline', title: 'Catch up tonight', lesson: 'debt',
      text: `You're about ${Math.round(debt)} hours short this week. ${
        alreadyEarly ? 'Last night was an early one. Another like it will help, and so will a later alarm if you can.'
        : target != null ? `Try to be asleep by ${formatClockMinutes(target)}.`
        : 'Go to bed 30 minutes earlier tonight.'}`,
    });
  }

  if (last?.bedtimeMinutes != null && usual != null) {
    const off = clockDistance(last.bedtimeMinutes, usual);
    const later = clockDistance(last.bedtimeMinutes, usual + off) < 1;
    if (off >= 45 && later) {
      found.push({
        id: 'late', icon: 'moon-outline', title: 'Back to your usual time', lesson: 'regularity',
        text: `You fell asleep ${roundTo5(off)} minutes later than usual. Aim for ${formatClockMinutes(roundTo5(usual))} tonight.`,
      });
    }
  }

  const week = points.filter(p => p.date > addDays(date, -7) && p.date <= date && hasSleep(p) && p.bedtimeMinutes != null);
  if (week.length >= 5 && usual != null) {
    const spread = week.reduce((sum, p) => sum + clockDistance(p.bedtimeMinutes!, usual), 0) / week.length;
    if (spread >= 45) {
      found.push({
        id: 'drift', icon: 'swap-vertical-outline', title: 'Steady your bedtime', lesson: 'regularity',
        text: `This week your bedtime was off by about ${roundTo5(spread)} minutes a night. A steadier time is the quickest way to a higher score.`,
      });
    }
  }

  if ((last?.awakeMinutes ?? 0) >= 30) {
    found.push({
      id: 'awake', icon: 'eye-outline', title: 'Fewer wake-ups', lesson: 'interruptions',
      text: `You were awake for ${last!.awakeMinutes} minutes during the night. A cooler room and fewer drinks late in the evening can help.`,
    });
  }

  if (links.length > 0) {
    const { habit, withScore, withoutScore } = links[0];
    const { icon, did, lesson } = describeHabit(habit);
    found.push({
      id: `habit-${habit.id}`, icon, title: 'What goes with your best nights', lesson,
      text: `On nights you ${did}, your score averaged ${withScore}, against ${withoutScore} on other nights.`,
    });
  }

  if (found.length === 0 && last && usual != null && (last.sleepScore ?? 0) >= HIGH_SCORE) {
    found.push({
      id: 'keep', icon: 'checkmark-circle-outline', title: 'Keep it going', lesson: 'regularity',
      text: `Last night worked. Do the same tonight and aim to be asleep by ${formatClockMinutes(roundTo5(usual))}.`,
    });
  }

  const pool = found.length > 0 ? found : GENERAL;
  return pool[dayNumber(date) % pool.length];
}
