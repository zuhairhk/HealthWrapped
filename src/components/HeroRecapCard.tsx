import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { PeriodSummary } from '../types/health';
import { colors, radii, s } from '../utils/theme';
import { formatNumber } from '../utils/summaryCalculations';
import { Icon } from './Icon';

interface Props {
  summary: PeriodSummary;
  stepGoal: number;
}

function periodWord(summary: PeriodSummary): string {
  if (summary.period === 'week') return 'this week';
  if (summary.period === 'month') return 'last 30 days';
  return `in ${summary.endDate.getFullYear()}`;
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

export function HeroRecapCard({ summary, stepGoal }: Props) {
  const change = summary.stepsChangePercent;
  const goal = Math.max(1, stepGoal);
  const progress = Math.min(1, summary.totalSteps / goal);

  return (
    <View style={styles.card}>
      <View style={styles.headerRow}>
        <Text style={styles.eyebrow}>STEPS · {periodWord(summary).toUpperCase()}</Text>
        {change != null && (
          <View style={styles.changePill}>
            <Icon
              name={change >= 0 ? 'caret-up' : 'caret-down'}
              size={11}
              color={change >= 0 ? colors.volt : '#FF8A7A'}
            />
            <Text style={[styles.changeText, { color: change >= 0 ? colors.volt : '#FF8A7A' }]}>
              {Math.abs(Math.round(change))}%
            </Text>
          </View>
        )}
      </View>

      <Text style={styles.bigNumber} numberOfLines={1} adjustsFontSizeToFit>
        {summary.totalSteps.toLocaleString()}
      </Text>
      <Text style={styles.subline}>
        {formatNumber(summary.avgDailySteps)} per day average
      </Text>

      {/* Goal progress */}
      <View style={styles.goalRow}>
        <View style={styles.goalTrack}>
          <View style={[styles.goalFill, { width: `${progress * 100}%` }]} />
        </View>
        <Text style={styles.goalText}>{Math.round(progress * 100)}%</Text>
      </View>
      <Text style={styles.goalLabel}>
        of your {formatNumber(goal)} step goal
      </Text>

      <View style={styles.divider} />

      <View style={styles.statsRow}>
        <Stat label="Distance" value={`${summary.totalDistanceKm.toFixed(1)} km`} />
        <View style={styles.statDivider} />
        <Stat label="Exercise" value={`${formatNumber(summary.totalExerciseMinutes)} min`} />
        <View style={styles.statDivider} />
        <Stat label="Workouts" value={String(summary.totalWorkouts)} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: s.md,
    marginBottom: 12,
    borderRadius: radii.lg + 8,
    padding: s.lg,
    backgroundColor: colors.ink,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: s.md,
  },
  eyebrow: {
    color: colors.volt,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.5,
  },
  changePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    borderRadius: 50,
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: colors.inkSoft,
  },
  changeText: {
    fontSize: 12,
    fontWeight: '800',
  },
  bigNumber: {
    color: colors.textOnDark,
    fontSize: 54,
    fontWeight: '900',
    letterSpacing: -2,
    lineHeight: 60,
  },
  subline: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: 14,
    fontWeight: '500',
    marginTop: 2,
  },
  goalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: s.md,
  },
  goalTrack: {
    flex: 1,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.inkSoft,
    overflow: 'hidden',
  },
  goalFill: {
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.volt,
  },
  goalText: {
    color: colors.volt,
    fontSize: 13,
    fontWeight: '800',
    minWidth: 36,
    textAlign: 'right',
  },
  goalLabel: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: 12,
    marginTop: 5,
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.1)',
    marginVertical: s.md,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stat: {
    flex: 1,
  },
  statValue: {
    color: colors.textOnDark,
    fontSize: 17,
    fontWeight: '800',
  },
  statLabel: {
    color: 'rgba(255,255,255,0.45)',
    fontSize: 12,
    fontWeight: '500',
    marginTop: 2,
  },
  statDivider: {
    width: 1,
    height: 28,
    backgroundColor: 'rgba(255,255,255,0.1)',
    marginRight: s.md,
  },
});
