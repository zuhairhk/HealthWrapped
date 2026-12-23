import { DailyDataPoint } from '../types/health';
import { addDays } from './localDate';
import { sleepDebt } from './recovery';
import { clockDistance, hasSleep, usualBedtime } from './sleepScore';
import { formatClockMinutes } from './summaryCalculations';
import { formatHours } from './trends';

export type LessonId =
  | 'duration' | 'regularity' | 'debt' | 'interruptions' | 'memory' | 'mood' | 'training' | 'appetite' | 'colds' | 'heart'
  | 'caffeine' | 'screens' | 'daylight' | 'writing' | 'meditation';

export interface Lesson {
  id: LessonId;
  group: 'why' | 'how';
  icon: string;
  title: string;
  body: string[];
  tip: string;
  // How far the finding can be trusted, in plain words
  limits: string;
  study: { kind: string; people?: string; cite: string; url: string };
}

// Every claim below was checked against the paper it cites. Keep it that way:
// no number goes in without a source, and a link is never written up as a cause.
// Links go to PubMed, where the summary is free. Journal sites often charge.
export const LESSONS: Lesson[] = [
  {
    id: 'duration', group: 'why', icon: 'time-outline',
    title: 'Most adults need at least seven hours',
    body: [
      'Two US sleep medicine groups reviewed the research and agreed that adults should sleep seven hours or more a night on a regular basis.',
      'Regularly sleeping less is linked with weight gain, diabetes, high blood pressure, heart disease, stroke and depression, and with more mistakes and accidents.',
    ],
    tip: 'Count back eight hours from your alarm. That is when to be in bed, with some room for falling asleep.',
    limits: 'Needs vary. Tempo gives full duration marks at eight hours, a little above the minimum.',
    study: { kind: 'Expert consensus', cite: 'Watson and others, Sleep, 2015', url: 'https://pubmed.ncbi.nlm.nih.gov/26039963/' },
  },
  {
    id: 'regularity', group: 'why', icon: 'repeat-outline',
    title: 'When you sleep may matter as much as how long',
    body: [
      'Researchers measured sleep with wrist sensors, then followed people for about six years. Those with the most irregular sleep had the highest risk of dying in that time. Steadier sleepers had a 20 to 48% lower risk.',
      'Regularity predicted that risk better than hours of sleep did.',
    ],
    tip: 'Pick a bedtime you can keep on weekends too, and stay within half an hour of it.',
    limits: 'This is a link, not proof of a cause. Poor health can also make sleep irregular. The average age was 63.',
    study: { kind: 'Long-term study', people: '60,977 adults', cite: 'Windred and others, Sleep, 2024', url: 'https://pubmed.ncbi.nlm.nih.gov/37738616/' },
  },
  {
    id: 'debt', group: 'why', icon: 'battery-half-outline',
    title: 'Short nights add up before you notice',
    body: [
      'Healthy adults were limited to six hours in bed a night for two weeks. Their results on thinking and attention tests kept getting worse, reaching the level of people kept awake for up to two nights.',
      'They rated themselves only slightly sleepier as it went on, so they mostly didn\'t notice.',
    ],
    tip: 'After a run of short nights, go by the hours you slept and not by how awake you feel.',
    limits: 'A small but tightly controlled lab experiment.',
    study: { kind: 'Lab experiment', people: '48 adults', cite: 'Van Dongen and others, Sleep, 2003', url: 'https://pubmed.ncbi.nlm.nih.gov/12683469/' },
  },
  {
    id: 'interruptions', group: 'why', icon: 'pulse-outline',
    title: 'Broken sleep wears you down too',
    body: [
      'A review compared sleep that was cut short with sleep that was repeatedly interrupted. Both left people sleepier, slower to react, worse at short-term memory tasks and in a lower mood.',
      'What mattered was how much sleep was lost or broken up, more than which of the two it was.',
    ],
    tip: 'Keep the room cool, dark and quiet. If you snore loudly or wake up gasping, tell a doctor, because sleep apnea is treatable.',
    limits: 'Waking briefly a few times a night is normal, and most people don\'t remember it.',
    study: { kind: 'Research review', cite: 'Bonnet and Arand, Sleep Medicine Reviews, 2003', url: 'https://pubmed.ncbi.nlm.nih.gov/14505597/' },
  },
  {
    id: 'memory', group: 'why', icon: 'bulb-outline',
    title: 'Deep sleep helps you keep what you learned',
    body: [
      'While you sleep, your brain replays recent memories and moves them into long-term storage. Much of that replay happens in deep sleep, and REM sleep may then help make the memories stable.',
      'Being awake is good for taking things in. Sleep is when they are filed.',
    ],
    tip: 'Before an exam or a big day, a full night is part of the preparation.',
    limits: 'Scientists still debate exactly how the stages share the work. A watch also estimates stages and can be wrong on any one night.',
    study: { kind: 'Research review', cite: 'Rasch and Born, Physiological Reviews, 2013', url: 'https://pubmed.ncbi.nlm.nih.gov/23589831/' },
  },
  {
    id: 'mood', group: 'why', icon: 'happy-outline',
    title: 'Better sleep can lift your mood',
    body: [
      'Researchers combined 65 trials that set out to improve people\'s sleep. When sleep got better, so did depression, anxiety and stress.',
      'The more sleep improved, the more people\'s mental health did too.',
    ],
    tip: 'On a hard week, protect your bedtime first.',
    limits: 'These were trials, so they point to a real effect. Sleep supports treatment and doesn\'t replace it.',
    study: { kind: '65 trials combined', people: '8,608 people', cite: 'Scott and others, Sleep Medicine Reviews, 2021', url: 'https://pubmed.ncbi.nlm.nih.gov/34607184/' },
  },
  {
    id: 'training', group: 'why', icon: 'barbell-outline',
    title: 'You train worse on six hours or less',
    body: [
      'Across 69 studies, people performed about 7.6% worse on average after sleeping six hours or less. Strength, endurance, power and skill all dropped.',
      'Afternoon and evening sessions suffered most. Morning ones were largely unaffected.',
    ],
    tip: 'After a short night, train in the morning or make it an easy session.',
    limits: 'About nine in ten participants were men, and results varied a lot between studies.',
    study: { kind: '69 studies combined', people: '959 people', cite: 'Craven and others, Sports Medicine, 2022', url: 'https://pubmed.ncbi.nlm.nih.gov/35708888/' },
  },
  {
    id: 'appetite', group: 'why', icon: 'restaurant-outline',
    title: 'Sleeping longer can calm your appetite',
    body: [
      'Adults who usually slept under six and a half hours were coached to spend longer in bed. They slept about 1.2 hours more a night and ate around 270 fewer calories a day than those who changed nothing.',
      'Nobody was asked to diet or exercise.',
    ],
    tip: 'If you are hungrier than usual after a short night, that may be the reason.',
    limits: 'The volunteers were overweight adults aged 21 to 40, so it may not apply to everyone.',
    study: { kind: 'Randomized trial', people: '80 adults', cite: 'Tasali and others, JAMA Internal Medicine, 2022', url: 'https://pubmed.ncbi.nlm.nih.gov/35129580/' },
  },
  {
    id: 'colds', group: 'why', icon: 'shield-checkmark-outline',
    title: 'Short sleepers catch colds more easily',
    body: [
      'Researchers tracked volunteers\' sleep for a week, then gave them nasal drops containing a cold virus.',
      'Those who slept under six hours had more than four times the odds of getting sick, compared with those who slept over seven.',
    ],
    tip: 'Before travel, or when people around you are sick, get your seven hours.',
    limits: 'A modest-sized study, so the true size of the effect is uncertain.',
    study: { kind: 'Virus exposure study', people: '164 adults', cite: 'Prather and others, Sleep, 2015', url: 'https://pubmed.ncbi.nlm.nih.gov/26118561/' },
  },
  {
    id: 'heart', group: 'why', icon: 'heart-outline',
    title: 'Sleep now counts toward heart health',
    body: [
      'In 2022 the American Heart Association added sleep to its core measures of heart health. It now sits beside diet, activity, smoking, weight, cholesterol, blood sugar and blood pressure.',
    ],
    tip: 'Treat your bedtime like your workouts: something you plan.',
    limits: 'Sleep is one of eight measures. It doesn\'t make up for the other seven.',
    study: { kind: 'Expert guidance', cite: 'Lloyd-Jones and others, Circulation, 2022', url: 'https://pubmed.ncbi.nlm.nih.gov/35766027/' },
  },
  {
    id: 'caffeine', group: 'how', icon: 'cafe-outline',
    title: 'Have your last coffee nine hours before bed',
    body: [
      'Across 24 studies, caffeine cut sleep by 45 minutes, added 12 minutes awake in the night and reduced deep sleep.',
      'To avoid losing sleep, the researchers put the last coffee about nine hours before bed. A strong pre-workout drink needed about 13.',
    ],
    tip: 'Switch to decaf after lunch for a week and watch your score.',
    limits: 'These are averages. People break down caffeine at very different speeds.',
    study: { kind: '24 studies combined', cite: 'Gardiner and others, Sleep Medicine Reviews, 2023', url: 'https://pubmed.ncbi.nlm.nih.gov/36870101/' },
  },
  {
    id: 'screens', group: 'how', icon: 'phone-portrait-outline',
    title: 'Bright screens push your body clock later',
    body: [
      'People read either a printed book or a bright e-reader in the hours before bed. With the e-reader they made less melatonin, the hormone that signals night, and took longer to fall asleep.',
      'Their body clock moved later, and they were less alert the next morning.',
    ],
    tip: 'Swap the last scroll for something on paper, or dim the screen as far as it goes.',
    limits: 'This tested reading for hours in a lab. A quick look at your phone may matter less.',
    study: { kind: 'Lab experiment', cite: 'Chang and others, PNAS, 2015', url: 'https://pubmed.ncbi.nlm.nih.gov/25535358/' },
  },
  {
    id: 'daylight', group: 'how', icon: 'sunny-outline',
    title: 'Time outside in the day goes with better nights',
    body: [
      'Among more than 400,000 UK adults, each extra hour spent outdoors in daylight went with fewer insomnia symptoms, less tiredness and an easier time getting up.',
      'Your body clock uses light to tell day from night.',
    ],
    tip: 'Take your first coffee or call outside.',
    limits: 'This is a link, not proof of a cause. People reported their own time outdoors.',
    study: { kind: 'Population study', people: '400,000+ adults', cite: 'Burns and others, Journal of Affective Disorders, 2021', url: 'https://pubmed.ncbi.nlm.nih.gov/34488088/' },
  },
  {
    id: 'writing', group: 'how', icon: 'book-outline',
    title: 'Writing tomorrow\'s list helps you drift off',
    body: [
      'Before a night in a sleep lab, people spent five minutes writing. Some listed what they had to do in the next few days, and others wrote about what they had already finished.',
      'The to-do list group fell asleep faster. The more specific the list, the faster they went.',
    ],
    tip: 'If you journal at night, finish with a specific list for tomorrow.',
    limits: 'One night in one lab, with healthy adults aged 18 to 30.',
    study: { kind: 'Lab experiment', people: '57 adults', cite: 'Scullin and others, Journal of Experimental Psychology: General, 2018', url: 'https://pubmed.ncbi.nlm.nih.gov/29058942/' },
  },
  {
    id: 'meditation', group: 'how', icon: 'leaf-outline',
    title: 'Meditation can help if you sleep badly',
    body: [
      'Researchers combined 18 trials of mindfulness meditation. It improved sleep quality more than comparison programs that only matched the time and attention people got.',
      'It did about as well as proven sleep treatments, though that evidence was weaker.',
    ],
    tip: 'Try ten minutes before bed for two weeks before you judge it.',
    limits: 'The trials were mostly in people who already had trouble sleeping.',
    study: { kind: '18 trials combined', people: '1,654 people', cite: 'Rusch and others, Annals of the New York Academy of Sciences, 2019', url: 'https://pubmed.ncbi.nlm.nih.gov/30575050/' },
  },
];

export function lessonById(id: LessonId): Lesson {
  return LESSONS.find(l => l.id === id)!;
}

// A different benefit each day, leaving out any already linked on the screen
export function lessonOfTheDay(dayNumber: number, skip: LessonId[] = []): Lesson {
  const pool = LESSONS.filter(l => l.group === 'why' && !skip.includes(l.id));
  return pool[dayNumber % pool.length];
}

const MIN_NIGHTS = 4;
const SHORT_NIGHT_HOURS = 6;
const CAFFEINE_GAP_MIN = 9 * 60;

function recentNights(points: DailyDataPoint[], date: string, days: number): DailyDataPoint[] {
  const from = addDays(date, 1 - days);
  return points.filter(p => p.date >= from && p.date <= date && hasSleep(p));
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const roundTo15 = (n: number) => Math.round(n / 15) * 15;

// The reader's own numbers for a lesson, or null when there is nothing honest to say
export function yourNights(id: LessonId, points: DailyDataPoint[], date: string): string | null {
  const week = recentNights(points, date, 7);
  const usual = usualBedtime(points, date);

  switch (id) {
    case 'duration':
    case 'heart':
    case 'mood':
      if (week.length < MIN_NIGHTS) return null;
      return `You averaged ${formatHours(mean(week.map(p => p.sleepHours!)))} a night over the past week.`;

    case 'regularity': {
      const timed = week.filter(p => p.bedtimeMinutes != null);
      if (usual == null || timed.length < MIN_NIGHTS) return null;
      const off = Math.round(mean(timed.map(p => clockDistance(p.bedtimeMinutes!, usual))));
      return `You usually fall asleep around ${formatClockMinutes(usual)}. This past week you were ${off} ${off === 1 ? 'minute' : 'minutes'} away from that on average.`;
    }

    case 'debt': {
      const debt = sleepDebt(points, date);
      if (debt == null) return null;
      const hours = Math.round(debt);
      return hours < 1
        ? 'You kept up with eight hours a night this past week.'
        : `At eight hours a night, you'd have slept about ${hours} ${hours === 1 ? 'hour' : 'hours'} more this past week.`;
    }

    case 'interruptions': {
      const recorded = week.filter(p => p.awakeMinutes != null);
      if (recorded.length < MIN_NIGHTS) return null;
      return `You were awake for about ${Math.round(mean(recorded.map(p => p.awakeMinutes!)))} minutes a night this past week.`;
    }

    case 'training':
    case 'appetite':
    case 'colds': {
      const nights = recentNights(points, date, 14);
      if (nights.length < 7) return null;
      const short = nights.filter(p => p.sleepHours! < SHORT_NIGHT_HOURS).length;
      return short === 0
        ? `None of your last ${nights.length} nights were under six hours.`
        : `${short} of your last ${nights.length} nights ${short === 1 ? 'was' : 'were'} under six hours.`;
    }

    case 'caffeine':
      if (usual == null) return null;
      return `You usually fall asleep around ${formatClockMinutes(usual)}, so your last coffee would be around ${formatClockMinutes(roundTo15(usual - CAFFEINE_GAP_MIN))}.`;

    default:
      return null;
  }
}
