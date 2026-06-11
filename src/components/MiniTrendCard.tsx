import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { TrendBucket } from '../types/health';
import { colors, s } from '../utils/theme';

type TrendMetric = 'steps' | 'calories' | 'exercise' | 'sleep' | 'sleepScore';

interface Props {
  buckets: TrendBucket[];
  metric: TrendMetric;
  onMetricChange: (m: TrendMetric) => void;
}

const METRICS: { key: TrendMetric; label: string }[] = [
  { key: 'steps', label: 'Steps' },
  { key: 'calories', label: 'Calories' },
  { key: 'exercise', label: 'Exercise' },
  { key: 'sleep', label: 'Sleep' },
  { key: 'sleepScore', label: 'Sleep Score' },
];

function getValue(bucket: TrendBucket, metric: TrendMetric): number {
  switch (metric) {
    case 'steps': return bucket.steps;
    case 'calories': return bucket.calories;
    case 'exercise': return bucket.exerciseMinutes;
    case 'sleep': return bucket.sleepHours;
    case 'sleepScore': return bucket.sleepScore;
  }
}

function formatValue(value: number, metric: TrendMetric): string {
  if (metric === 'steps') {
    return value >= 1000 ? `${(value / 1000).toFixed(1)}k` : String(Math.round(value));
  }
  if (metric === 'sleep') {
    return `${value.toFixed(1)}h`;
  }
  return String(Math.round(value));
}

export function MiniTrendCard({ buckets, metric, onMetricChange }: Props) {
  if (buckets.length === 0) return null;

  const values = buckets.map(b => getValue(b, metric));
  const maxVal = Math.max(...values, 1);
  const BAR_MAX_HEIGHT = 80;

  return (
    <View style={styles.card}>
      <Text style={styles.title}>Trends</Text>
      {/* Metric tabs */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.tabsScroll}
        contentContainerStyle={styles.tabs}
      >
        {METRICS.map(m => {
          const active = m.key === metric;
          return (
            <TouchableOpacity
              key={m.key}
              onPress={() => onMetricChange(m.key)}
              style={[styles.tab, active && styles.tabActive]}
            >
              <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>
                {m.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>

      {/* Bar chart */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chartContent}
      >
        {buckets.map((bucket, idx) => {
          const val = getValue(bucket, metric);
          const isPeak = val === maxVal && val > 0;
          const barHeight = maxVal > 0 ? Math.max(4, (val / maxVal) * BAR_MAX_HEIGHT) : 4;
          return (
            <View key={bucket.date + idx} style={styles.barCol}>
              <Text style={[styles.barValueLabel, isPeak && styles.barValuePeak]}>
                {formatValue(val, metric)}
              </Text>
              <View style={[styles.barTrack, { height: BAR_MAX_HEIGHT }]}>
                <View
                  style={{
                    width: 18,
                    height: barHeight,
                    backgroundColor: isPeak ? colors.volt : colors.text,
                    borderRadius: 4,
                    alignSelf: 'flex-end',
                  }}
                />
              </View>
              <Text style={styles.barLabel}>{bucket.label}</Text>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginHorizontal: s.md,
    marginBottom: s.md,
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: s.md,
  },
  title: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
    marginBottom: s.sm,
  },
  tabsScroll: {
    marginBottom: s.md,
  },
  tabs: {
    flexDirection: 'row',
    gap: s.sm,
    paddingRight: s.sm,
  },
  tab: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: colors.accentDim,
  },
  tabActive: {
    backgroundColor: colors.text,
  },
  tabLabel: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '600',
  },
  tabLabelActive: {
    color: colors.textOnDark,
    fontWeight: '700',
  },
  chartContent: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingBottom: 4,
    gap: 8,
  },
  barCol: {
    alignItems: 'center',
    width: 36,
  },
  barValueLabel: {
    color: colors.muted,
    fontSize: 9,
    marginBottom: 3,
  },
  barValuePeak: {
    color: colors.text,
    fontWeight: '800',
  },
  barTrack: {
    justifyContent: 'flex-end',
    alignItems: 'center',
  },
  barLabel: {
    color: colors.muted,
    fontSize: 10,
    marginTop: 4,
    textAlign: 'center',
  },
});
