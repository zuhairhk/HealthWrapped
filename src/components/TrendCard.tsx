import React, { useMemo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useDailyLog } from '../hooks/DailyLogProvider';
import { DailyDataPoint } from '../types/health';
import { colourFor } from '../utils/colours';
import { buildTrend, TrendMetric, TrendRange } from '../utils/trends';
import { colors, radii, s } from '../utils/theme';
import { Icon } from './Icon';
import { LineChart } from './LineChart';

interface Props {
  metric: TrendMetric;
  range: TrendRange;
  points: DailyDataPoint[];
  today: string;
  onOpen: () => void;
}

export function TrendCard({ metric, range, points, today, onOpen }: Props) {
  const { colours } = useDailyLog();
  const trend = useMemo(() => buildTrend(points, metric, range, today), [points, metric, range, today]);
  const values = useMemo(() => trend.points.map(p => p.value), [trend]);
  const per = metric.total ? `average per ${trend.bucket}` : metric.key.startsWith('sleep') ? 'average per night' : 'average per day';
  const average = trend.average != null
    ? `${metric.total ? trend.average.toFixed(1) : metric.format(trend.average)}${metric.unit ? ` ${metric.unit}` : ''}`
    : null;

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={onOpen}
      activeOpacity={0.8}
      accessibilityRole="button"
      accessibilityLabel={`${metric.title}. ${average ? `${average} ${per}` : 'No data'}. Opens full screen.`}
    >
      <View style={styles.header}>
        <Icon name={metric.icon} size={15} color={colors.text} />
        <Text style={styles.title}>{metric.title}</Text>
        <Icon name="expand-outline" size={15} color={colors.faint} />
      </View>
      {average ? (
        <>
          <Text style={styles.value}>{average}<Text style={styles.per}>  {per}</Text></Text>
          <LineChart color={colourFor(colours.charts).strong} values={values} height={84} accessibilityLabel={`${metric.title} line graph`} />
        </>
      ) : (
        <Text style={styles.empty}>Nothing recorded in this period</Text>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radii.lg, padding: s.md, marginBottom: 12 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  title: { flex: 1, color: colors.text, fontSize: 15, fontWeight: '800' },
  value: { color: colors.text, fontSize: 24, fontWeight: '900', letterSpacing: -0.5, marginBottom: 6 },
  per: { color: colors.muted, fontSize: 13, fontWeight: '500', letterSpacing: 0 },
  empty: { color: colors.muted, fontSize: 14, paddingVertical: s.md },
});
