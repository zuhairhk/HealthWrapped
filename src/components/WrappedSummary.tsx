import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { YearlySummary } from '../types/health';
import { formatClockMinutes, formatNumber } from '../utils/summaryCalculations';

interface Props {
  summary: YearlySummary;
  text: string;
  sub: string;
}

// The whole year on one card. Used on screen and in the shared image.
export function WrappedSummary({ summary, text, sub }: Props) {
  const stats: [string, string][] = [
    ['Steps', formatNumber(summary.totalSteps)],
    ['Distance', `${Math.round(summary.totalDistance).toLocaleString('en-US')} km`],
    ['Workouts', String(summary.totalWorkouts)],
  ];
  const top = summary.workoutTypeBreakdown[0];
  if (top) stats.push(['Top activity', top.type]);
  if (summary.avgSleepHours > 0) stats.push(['Average sleep', `${summary.avgSleepHours} hrs`]);
  if (summary.avgBedtimeMinutes != null) stats.push(['Average bedtime', formatClockMinutes(summary.avgBedtimeMinutes)]);
  if (summary.streaks.longestStepStreak > 1) stats.push(['Best 10K streak', `${summary.streaks.longestStepStreak} days`]);

  return (
    <View>
      <Text style={[styles.title, { color: text }]}>My {summary.year}{'\n'}in tempo</Text>
      {stats.map(([label, value]) => (
        <View key={label} style={[styles.row, { borderTopColor: sub }]}>
          <Text style={[styles.label, { color: text }]}>{label}</Text>
          <Text style={[styles.value, { color: text }]} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 44, lineHeight: 46, fontWeight: '900', fontStyle: 'italic', letterSpacing: -2, marginBottom: 20 },
  row: { flexDirection: 'row', alignItems: 'baseline', gap: 12, borderTopWidth: 1, paddingVertical: 10 },
  label: { fontSize: 15, fontWeight: '500' },
  value: { flex: 1, textAlign: 'right', fontSize: 22, fontWeight: '900', letterSpacing: -0.5 },
});
