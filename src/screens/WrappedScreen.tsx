import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Animated,
  Dimensions,
  Easing,
  PixelRatio,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { captureRef } from 'react-native-view-shot';
import Share from 'react-native-share';
import { useHealthData } from '../hooks/useHealthData';
import { YearlySummary } from '../types/health';
import { colors, s } from '../utils/theme';
import { formatNumber, formatDistance, formatClockMinutes, monthName } from '../utils/summaryCalculations';
import { defaultWrappedYear } from '../utils/dateRanges';
import { parseLocalDate } from '../utils/localDate';
import { Icon } from '../components/Icon';
import { WrappedShareCard, WrappedShareStat } from '../components/WrappedShareCard';
import { WrappedSummary } from '../components/WrappedSummary';

const { width: SCREEN_W } = Dimensions.get('window');

let Haptics: any = null;
try { Haptics = require('react-native-haptic-feedback').default; } catch {}

function buzz() {
  try { Haptics?.trigger('impactLight', { enableVibrateFallback: false }); } catch {}
}

interface Props {
  onClose: () => void;
}

type SlideTheme = 'ink' | 'volt' | 'light';

interface Slide {
  eyebrow: string;
  value: string;
  detail?: string;
  icon: string;
  theme: SlideTheme;
  summary?: boolean;
}

function buildSlides(summary: YearlySummary): Slide[] {
  const top = summary.workoutTypeBreakdown[0];
  const slides: Omit<Slide, 'theme'>[] = [
    {
      eyebrow: `${summary.year} WRAPPED`,
      value: 'Your year in motion',
      detail: 'Tap to step through your stats',
      icon: 'pulse',
    },
    {
      eyebrow: 'TOTAL STEPS',
      value: formatNumber(summary.totalSteps),
      detail: `${formatNumber(summary.avgDailySteps)} per day average`,
      icon: 'footsteps-outline',
    },
    {
      eyebrow: 'BEST STEP DAY',
      value: formatNumber(summary.bestStepDay.value),
      detail: parseLocalDate(summary.bestStepDay.date).toLocaleDateString('en-US', { month: 'long', day: 'numeric' }),
      icon: 'trophy-outline',
    },
    {
      eyebrow: 'DISTANCE COVERED',
      value: formatDistance(summary.totalDistance),
      detail: 'On foot, all year long',
      icon: 'navigate-outline',
    },
    {
      eyebrow: 'WORKOUTS',
      value: String(summary.totalWorkouts),
      detail: `${summary.totalExerciseMinutes.toLocaleString()} minutes of exercise`,
      icon: 'barbell-outline',
    },
    ...(summary.longestWorkout ? [{
      eyebrow: 'LONGEST WORKOUT',
      value: `${summary.longestWorkout.duration} min`,
      detail: `${summary.longestWorkout.type} on ${new Date(summary.longestWorkout.startDate).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}`,
      icon: 'stopwatch-outline',
    }] : []),
    ...(top ? [{
      eyebrow: 'FAVOURITE ACTIVITY',
      value: top.type,
      detail: `${top.count} sessions, ${Math.round(top.totalMinutes / 60)} hours total`,
      icon: 'star-outline',
    }] : []),
    {
      eyebrow: 'ACTIVE CALORIES',
      value: formatNumber(summary.totalActiveCalories),
      detail: 'Total energy burned',
      icon: 'flame-outline',
    },
    ...(summary.totalFlightsClimbed > 0 ? [{
      eyebrow: 'FLIGHTS CLIMBED',
      value: formatNumber(summary.totalFlightsClimbed),
      detail: `Roughly ${Math.round(summary.totalFlightsClimbed * 3)} metres of vertical climb`,
      icon: 'trending-up-outline',
    }] : []),
    {
      eyebrow: 'MOST ACTIVE MONTH',
      value: monthName(summary.mostActiveMonth),
      detail: `${formatNumber(summary.monthlyData[summary.mostActiveMonth - 1]?.totalSteps ?? 0)} steps`,
      icon: 'calendar-outline',
    },
    ...(summary.avgSleepHours > 0 ? [{
      eyebrow: 'AVERAGE SLEEP',
      value: `${summary.avgSleepHours} hrs`,
      detail: `Consistency score ${summary.sleepConsistencyScore}/100`,
      icon: 'moon-outline',
    }] : []),
    ...(summary.longestSleep ? [{
      eyebrow: 'LONGEST SLEEP',
      value: `${summary.longestSleep.value} hrs`,
      detail: `${new Date(summary.longestSleep.date + 'T00:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}. Fully recharged.`,
      icon: 'bed-outline',
    }] : []),
    ...(summary.shortestSleep ? [{
      eyebrow: 'SHORTEST SLEEP',
      value: `${summary.shortestSleep.value} hrs`,
      detail: `${new Date(summary.shortestSleep.date + 'T00:00:00').toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}. And you still showed up.`,
      icon: 'cafe-outline',
    }] : []),
    ...(summary.avgBedtimeMinutes != null ? [{
      eyebrow: 'AVERAGE BEDTIME',
      value: formatClockMinutes(summary.avgBedtimeMinutes),
      detail: summary.avgBedtimeMinutes <= -60 ? 'Early to bed. Respect.' : summary.avgBedtimeMinutes <= 30 ? 'Right around midnight' : 'Night owl energy',
      icon: 'moon',
    }] : []),
    ...(summary.avgWakeMinutes != null ? [{
      eyebrow: 'AVERAGE WAKE TIME',
      value: formatClockMinutes(summary.avgWakeMinutes),
      detail: summary.avgWakeMinutes <= 6 * 60 ? 'Up before the sun' : summary.avgWakeMinutes <= 8 * 60 ? 'Rise and grind' : 'Slow mornings',
      icon: 'sunny-outline',
    }] : []),
    ...(summary.maxHeartRate ? [{
      eyebrow: 'PEAK HEART RATE',
      value: `${summary.maxHeartRate} bpm`,
      detail: 'Your hardest effort of the year',
      icon: 'heart',
    }] : []),
    ...(summary.fastestPace ? [{
      eyebrow: 'FASTEST PACE',
      value: `${Math.floor(summary.fastestPace.minPerKm)}'${String(Math.round((summary.fastestPace.minPerKm % 1) * 60)).padStart(2, '0')}"`,
      detail: `Per km, on ${new Date(summary.fastestPace.date).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}`,
      icon: 'speedometer-outline',
    }] : []),
    ...(summary.avgRestingHeartRate ? [{
      eyebrow: 'RESTING HEART RATE',
      value: `${summary.avgRestingHeartRate} bpm`,
      detail: summary.avgRestingHeartRate <= 60 ? 'Athlete level' : summary.avgRestingHeartRate <= 70 ? 'Excellent shape' : 'Getting stronger',
      icon: 'heart-outline',
    }] : []),
    {
      eyebrow: 'BEST STREAK',
      value: `${summary.streaks.longestStepStreak} days`,
      detail: 'Consecutive days over 10,000 steps',
      icon: 'flash-outline',
    },
    {
      eyebrow: `${summary.year} WRAPPED`,
      value: '',
      icon: 'sparkles',
      summary: true,
    },
  ];

  const themes: SlideTheme[] = ['ink', 'volt', 'light'];
  return slides.map((sl, i) => ({
    ...sl,
    theme: i === 0 ? 'ink' : i === slides.length - 1 ? 'volt' : themes[i % 3],
  }));
}

const THEME_STYLES: Record<SlideTheme, {
  bg: string; text: string; sub: string; chip: string; chipIcon: string; ghost: string;
}> = {
  ink:   { bg: colors.ink,  text: '#FFFFFF', sub: 'rgba(255,255,255,0.55)', chip: colors.volt,    chipIcon: '#111111', ghost: 'rgba(255,255,255,0.05)' },
  volt:  { bg: colors.volt, text: '#111111', sub: 'rgba(17,17,17,0.6)',     chip: '#111111',      chipIcon: colors.volt, ghost: 'rgba(17,17,17,0.06)' },
  light: { bg: colors.bg,   text: '#111111', sub: colors.muted,             chip: colors.volt,    chipIcon: '#111111', ghost: 'rgba(17,17,17,0.05)' },
};

export function WrappedScreen({ onClose }: Props) {
  const currentYear = new Date().getFullYear();
  const [year, setYear] = useState(defaultWrappedYear(new Date()));
  const { summary, loading } = useHealthData(year);
  const [index, setIndex] = useState(0);
  const [sharing, setSharing] = useState(false);
  const anim = useRef(new Animated.Value(0)).current;
  const shareCardRef = useRef<View>(null);

  // New users in January have no last year to look back on
  useEffect(() => {
    if (summary && summary.year === year && year !== currentYear && summary.totalSteps === 0) {
      setYear(currentYear);
    }
  }, [summary]);

  useEffect(() => {
    anim.setValue(0);
    Animated.timing(anim, {
      toValue: 1,
      duration: 550,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [index]);

  if (loading || !summary) {
    return (
      <View style={[styles.center, { backgroundColor: colors.ink }]}>
        <Icon name="sparkles" size={28} color={colors.volt} />
        <Text style={styles.loadingText}>Preparing your Wrapped…</Text>
      </View>
    );
  }

  const slides = buildSlides(summary);
  const slide = slides[Math.min(index, slides.length - 1)];
  const t = THEME_STYLES[slide.theme];
  const isLast = index === slides.length - 1;

  const goNext = () => {
    if (isLast) return; // the summary stays put until Share or Done
    buzz();
    setIndex(i => i + 1);
  };
  const goPrev = () => {
    if (index === 0) return;
    buzz();
    setIndex(i => i - 1);
  };

  const handleShare = async () => {
    setSharing(true);
    try {
      const url = await captureRef(shareCardRef, {
        format: 'png',
        quality: 1,
        result: 'tmpfile',
        width: 1080 / PixelRatio.get(),
        height: 1920 / PixelRatio.get(),
      });
      await Share.open({ url, type: 'image/png', failOnCancel: false });
    } catch (e) {
      console.warn('[Wrapped] share failed:', e);
      Alert.alert('Could not share', 'Please try again.');
    } finally {
      setSharing(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: t.bg }]}>
      <WrappedShareCard ref={shareCardRef} icon={slide.icon} bg={t.bg} text={t.text} ghost={t.ghost}>
        {slide.summary
          ? <WrappedSummary summary={summary} text={t.text} sub={t.sub} />
          : <WrappedShareStat {...slide} text={t.text} sub={t.sub} chip={t.chip} chipIcon={t.chipIcon} />}
      </WrappedShareCard>

      {/* Giant ghost icon backdrop */}
      <View style={styles.ghostWrap} pointerEvents="none">
        <Icon name={slide.icon} size={SCREEN_W * 1.1} color={t.ghost} />
      </View>

      {/* Progress */}
      <View style={styles.topBar}>
        <View style={styles.progressBar}>
          {slides.map((_, i) => (
            <View
              key={i}
              style={[
                styles.segment,
                { backgroundColor: slide.theme === 'volt' ? 'rgba(17,17,17,0.15)' : 'rgba(127,127,127,0.25)' },
                i <= index && { backgroundColor: slide.theme === 'volt' ? '#111111' : colors.volt },
              ]}
            />
          ))}
        </View>
        <TouchableOpacity onPress={onClose} style={styles.closeBtn} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close">
          <Icon name="close" size={20} color={t.sub} />
        </TouchableOpacity>
      </View>

      {/* Slide content */}
      <Animated.View
        style={[
          styles.content,
          {
            opacity: anim,
            transform: [
              { translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [28, 0] }) },
            ],
          },
        ]}
      >
        {slide.summary ? (
          <WrappedSummary summary={summary} text={t.text} sub={t.sub} />
        ) : (
          <>
            <View style={[styles.iconChip, { backgroundColor: t.chip }]}>
              <Icon name={slide.icon} size={26} color={t.chipIcon} />
            </View>
            <Text style={[styles.eyebrow, { color: t.sub }]}>{slide.eyebrow}</Text>
            <Text
              style={[styles.value, { color: t.text }]}
              numberOfLines={2}
              adjustsFontSizeToFit
            >
              {slide.value}
            </Text>
            {slide.detail ? (
              <Text style={[styles.detail, { color: t.sub }]}>{slide.detail}</Text>
            ) : null}
          </>
        )}
      </Animated.View>

      {/* Footer */}
      <View style={styles.footer}>
        <Text style={[styles.counter, { color: t.sub }]}>
          {index + 1} / {slides.length}
        </Text>
        <View style={styles.footerActions}>
          {index > 0 && (
            <TouchableOpacity
              onPress={handleShare}
              disabled={sharing}
              style={[
                styles.shareBtn,
                { borderColor: t.sub },
                slide.summary && [styles.shareBtnMain, { backgroundColor: t.text }],
                sharing && styles.shareBtnBusy,
              ]}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={slide.summary ? 'Share your year' : 'Share this card'}
            >
              <Icon name="share-outline" size={17} color={slide.summary ? t.bg : t.text} />
              <Text style={[styles.shareText, { color: slide.summary ? t.bg : t.text }]}>
                {slide.summary ? 'Share your year' : 'Share'}
              </Text>
            </TouchableOpacity>
          )}
          {isLast && (
            <TouchableOpacity onPress={onClose} style={styles.doneBtn} activeOpacity={0.7} accessibilityRole="button">
              <Text style={[styles.doneText, { color: t.text }]}>Done</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      {/* Tap zones */}
      <View style={styles.tapZones} pointerEvents="box-none">
        <TouchableOpacity style={styles.tapLeft} onPress={goPrev} activeOpacity={1} />
        <TouchableOpacity style={styles.tapRight} onPress={goNext} activeOpacity={1} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: s.md },
  loadingText: { color: 'rgba(255,255,255,0.6)', fontSize: 15 },
  ghostWrap: {
    ...(StyleSheet.absoluteFill as object),
    alignItems: 'flex-end',
    justifyContent: 'flex-end',
    right: -SCREEN_W * 0.3,
    bottom: -SCREEN_W * 0.2,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 64,
    paddingHorizontal: s.md,
    gap: s.md,
    zIndex: 10,
  },
  progressBar: {
    flex: 1,
    flexDirection: 'row',
    gap: 3,
  },
  segment: {
    flex: 1,
    height: 3,
    borderRadius: 2,
  },
  closeBtn: {
    padding: 2,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: s.lg,
  },
  iconChip: {
    width: 56,
    height: 56,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: s.lg,
  },
  eyebrow: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 2.5,
    marginBottom: s.sm,
  },
  value: {
    fontSize: 72,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: -3,
    lineHeight: 78,
  },
  detail: {
    fontSize: 17,
    fontWeight: '500',
    lineHeight: 25,
    marginTop: s.md,
    maxWidth: 300,
  },
  footer: {
    paddingHorizontal: s.lg,
    paddingBottom: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 10,
  },
  counter: {
    fontSize: 13,
    fontWeight: '700',
  },
  footerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: s.sm,
  },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 50,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  shareBtnBusy: { opacity: 0.5 },
  shareText: {
    fontSize: 14,
    fontWeight: '700',
  },
  shareBtnMain: { borderWidth: 0, paddingHorizontal: 22, paddingVertical: 14 },
  doneBtn: {
    paddingHorizontal: s.sm,
    paddingVertical: 12,
  },
  doneText: {
    fontSize: 15,
    fontWeight: '800',
  },
  tapZones: {
    ...(StyleSheet.absoluteFill as object),
    flexDirection: 'row',
    zIndex: 5,
  },
  tapLeft: { flex: 1 },
  tapRight: { flex: 2 },
});
