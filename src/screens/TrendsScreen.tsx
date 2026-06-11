import React, { useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useHealthData } from '../hooks/useHealthData';
import { MonthlySummary } from '../types/health';
import { colors, radii, s } from '../utils/theme';
import { monthName } from '../utils/summaryCalculations';
import { sleepScoreFor } from '../utils/periodSummary';
import { Icon } from '../components/Icon';

interface MetricConfig {
  key: string;
  title: string;
  icon: string;
  getValue: (m: MonthlySummary) => number;
  format: (v: number) => string;
  detailLine: (m: MonthlySummary) => string;
}

const METRICS: MetricConfig[] = [
  {
    key: 'steps',
    title: 'Steps',
    icon: 'footsteps-outline',
    getValue: m => m.totalSteps,
    format: v => v >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(Math.round(v)),
    detailLine: m => `${m.totalSteps.toLocaleString()} steps · ${m.avgDailySteps.toLocaleString()} per day avg`,
  },
  {
    key: 'workouts',
    title: 'Workouts',
    icon: 'barbell-outline',
    getValue: m => m.workoutCount,
    format: v => String(Math.round(v)),
    detailLine: m => `${m.workoutCount} workout${m.workoutCount !== 1 ? 's' : ''} · ${Math.round(m.totalExerciseMinutes / 60)}h total exercise`,
  },
  {
    key: 'calories',
    title: 'Active Calories',
    icon: 'flame-outline',
    getValue: m => m.totalCalories,
    format: v => v >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(Math.round(v)),
    detailLine: m => `${Math.round(m.totalCalories).toLocaleString()} kcal burned`,
  },
  {
    key: 'sleep',
    title: 'Avg Sleep',
    icon: 'moon-outline',
    getValue: m => m.avgSleepHours,
    format: v => `${v.toFixed(1)}h`,
    detailLine: m => m.avgSleepHours > 0
      ? `${m.avgSleepHours.toFixed(1)} hours average per night`
      : 'No sleep data this month',
  },
  {
    key: 'sleepScore',
    title: 'Sleep Score',
    icon: 'bed-outline',
    getValue: m => m.avgSleepHours > 0 ? sleepScoreFor(m.avgSleepHours) : 0,
    format: v => String(Math.round(v)),
    detailLine: m => m.avgSleepHours > 0
      ? `Score ${sleepScoreFor(m.avgSleepHours)}/100, based on ${m.avgSleepHours.toFixed(1)}h average sleep`
      : 'No sleep data this month',
  },
  {
    key: 'distance',
    title: 'Distance',
    icon: 'navigate-outline',
    getValue: m => m.totalDistance,
    format: v => `${v.toFixed(0)}`,
    detailLine: m => `${m.totalDistance.toFixed(1)} km covered`,
  },
];

function TrendSection({ metric, months }: { metric: MetricConfig; months: MonthlySummary[] }) {
  const [selected, setSelected] = useState<number | null>(null);
  const values = months.map(m => metric.getValue(m));
  const max = Math.max(...values, 1);
  const nonZero = values.filter(v => v > 0);
  const avg = nonZero.length > 0 ? nonZero.reduce((a, b) => a + b, 0) / nonZero.length : 0;
  const bestIdx = values.indexOf(Math.max(...values));

  const selectedMonth = selected !== null ? months[selected] : null;
  const selectedValue = selected !== null ? values[selected] : 0;
  const vsAvg = avg > 0 && selectedValue > 0
    ? Math.round(((selectedValue - avg) / avg) * 100)
    : null;

  return (
    <View style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={styles.cardIconChip}>
          <Icon name={metric.icon} size={14} color={colors.text} />
        </View>
        <Text style={styles.cardTitle}>{metric.title}</Text>
        {selected !== null && (
          <TouchableOpacity onPress={() => setSelected(null)} hitSlop={8}>
            <Icon name="close-circle" size={18} color={colors.faint} />
          </TouchableOpacity>
        )}
      </View>

      {/* Tappable bars */}
      <View style={styles.barsRow}>
        {months.map((m, i) => {
          const v = values[i];
          const h = max > 0 ? Math.max(3, (v / max) * 72) : 3;
          const isSelected = selected === i;
          const isPeak = i === bestIdx && v > 0;
          return (
            <TouchableOpacity
              key={m.month}
              style={styles.barCol}
              onPress={() => setSelected(isSelected ? null : i)}
              activeOpacity={0.6}
            >
              <View style={styles.barTrack}>
                <View
                  style={[
                    styles.bar,
                    { height: h },
                    isPeak && !isSelected && { backgroundColor: colors.volt },
                    isSelected && styles.barSelected,
                  ]}
                />
              </View>
              <Text style={[styles.barLabel, isSelected && styles.barLabelSelected]}>
                {monthName(m.month).slice(0, 1)}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Detail strip — shows when a month is tapped */}
      {selectedMonth ? (
        <View style={styles.detailStrip}>
          <View style={styles.detailTop}>
            <Text style={styles.detailMonth}>{monthName(selectedMonth.month)}</Text>
            <Text style={styles.detailValue}>{metric.format(selectedValue)}</Text>
          </View>
          <Text style={styles.detailLine}>{metric.detailLine(selectedMonth)}</Text>
          {vsAvg !== null && (
            <View style={styles.detailCompareRow}>
              <Icon
                name={vsAvg >= 0 ? 'caret-up' : 'caret-down'}
                size={11}
                color={vsAvg >= 0 ? colors.green : colors.red}
              />
              <Text style={[styles.detailCompare, { color: vsAvg >= 0 ? colors.green : colors.red }]}>
                {Math.abs(vsAvg)}% {vsAvg >= 0 ? 'above' : 'below'} monthly average
              </Text>
            </View>
          )}
        </View>
      ) : (
        <Text style={styles.hint}>Tap a month to inspect</Text>
      )}
    </View>
  );
}

export function TrendsScreen() {
  const { summary, loading } = useHealthData(new Date().getFullYear());

  if (loading || !summary) {
    return <View style={styles.center}><ActivityIndicator color={colors.text} /></View>;
  }

  const months = summary.monthlyData;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.scroll}
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.title}>Trends</Text>
      <Text style={styles.subtitle}>{new Date().getFullYear()} month by month</Text>

      {METRICS.map(metric => (
        <TrendSection key={metric.key} metric={metric} months={months} />
      ))}

      <View style={{ height: s.xl * 2 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  scroll: { paddingHorizontal: s.md, paddingTop: s.md },
  center: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  title: {
    color: colors.text,
    fontSize: 26,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  subtitle: {
    color: colors.faint,
    fontSize: 13,
    marginTop: 2,
    marginBottom: s.md,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: radii.lg,
    padding: s.md,
    marginBottom: s.md,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: s.md,
  },
  cardIconChip: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: colors.voltDim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    flex: 1,
    color: colors.text,
    fontSize: 15,
    fontWeight: '800',
  },
  barsRow: {
    flexDirection: 'row',
    gap: 4,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
  },
  barTrack: {
    height: 72,
    justifyContent: 'flex-end',
    width: '100%',
    alignItems: 'center',
  },
  bar: {
    width: '70%',
    backgroundColor: '#D9D9D3',
    borderRadius: 4,
  },
  barSelected: {
    backgroundColor: colors.text,
  },
  barLabel: {
    color: colors.faint,
    fontSize: 10,
    marginTop: 5,
    fontWeight: '600',
  },
  barLabelSelected: {
    color: colors.text,
    fontWeight: '800',
  },
  detailStrip: {
    marginTop: s.md,
    backgroundColor: colors.bg,
    borderRadius: radii.md,
    padding: s.md,
  },
  detailTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  detailMonth: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '800',
  },
  detailValue: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  detailLine: {
    color: colors.muted,
    fontSize: 13,
    marginTop: 4,
  },
  detailCompareRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginTop: 6,
  },
  detailCompare: {
    fontSize: 12,
    fontWeight: '700',
  },
  hint: {
    color: colors.faint,
    fontSize: 11,
    textAlign: 'center',
    marginTop: s.sm,
  },
});
