import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { LandscapePage } from '../components/LandscapePage';
import { LineChart } from '../components/LineChart';
import { RangeControl } from '../components/RangeControl';
import { useDailyHistory } from '../hooks/DailyHistoryProvider';
import { useDailyLog } from '../hooks/DailyLogProvider';
import { colourFor } from '../utils/colours';
import { parseLocalDate } from '../utils/localDate';
import { colors } from '../utils/theme';
import { BucketSize, buildTrend, rangeStart, TrendMetric, TrendRange, trendPointLabel } from '../utils/trends';

interface Props {
  metric: TrendMetric;
  initialRange: TrendRange;
  onClose: () => void;
}

const X_LABELS = 5;

function axisLabel(date: string, bucket: BucketSize, count: number): string {
  const d = parseLocalDate(date);
  if (bucket === 'month') return d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
  if (bucket === 'day' && count <= 7) return d.toLocaleDateString('en-US', { weekday: 'short' });
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function TrendDetailScreen({ metric, initialRange, onClose }: Props) {
  const { points, today, loadBackTo, loadingOlder } = useDailyHistory();
  const { colours } = useDailyLog();
  const [range, setRange] = useState(initialRange);
  const [selected, setSelected] = useState<number | null>(null);
  const { height } = useWindowDimensions();

  useEffect(() => {
    setSelected(null);
    loadBackTo(range === 'all' ? 'all' : rangeStart(range, today, today));
  }, [range, today, loadBackTo]);

  const trend = useMemo(() => buildTrend(points, metric, range, today), [points, metric, range, today]);
  const values = useMemo(() => trend.points.map(p => p.value), [trend]);

  const xLabels = useMemo(() => {
    const n = trend.points.length;
    const count = Math.min(X_LABELS, n);
    return Array.from({ length: count }, (_, i) => {
      const at = count === 1 ? 0 : Math.round((i * (n - 1)) / (count - 1));
      return axisLabel(trend.points[at].from, trend.bucket, n);
    });
  }, [trend]);

  const withUnit = (v: number, average = false) =>
    `${average && metric.total ? v.toFixed(1) : metric.format(v)}${metric.unit ? ` ${metric.unit}` : ''}`;
  const picked = selected != null ? trend.points[selected] : null;
  const headline = picked
    ? picked.value != null ? withUnit(picked.value) : 'No data'
    : trend.average != null ? withUnit(trend.average, true) : 'No data';
  const caption = picked
    ? `${trendPointLabel(picked, trend.bucket)}${!metric.total && trend.bucket !== 'day' ? ', daily average' : ''}`
    : `Average per ${metric.total ? trend.bucket : metric.key.startsWith('sleep') ? 'night' : 'day'}`;

  return (
    <LandscapePage
      onClose={onClose}
      header={<>
        <View style={styles.headText}>
          <Text style={styles.title}>{metric.title}</Text>
          <View style={styles.valueRow}>
            <Text style={styles.value}>{headline}</Text>
            <Text style={styles.caption} numberOfLines={1}>{caption}</Text>
          </View>
        </View>
        {loadingOlder && <ActivityIndicator color={colors.text} />}
        <View style={styles.range}><RangeControl range={range} onChange={setRange} /></View>
      </>}
    >
      <LineChart
        color={colourFor(colours.charts).strong}
        values={values}
        height={Math.max(120, height - 150)}
        average={trend.average}
        formatScale={metric.format}
        xLabels={xLabels}
        selected={selected}
        onSelect={setSelected}
        accessibilityLabel={`${metric.title}. ${headline}, ${caption}`}
      />
    </LandscapePage>
  );
}

const styles = StyleSheet.create({
  headText: { flex: 1 },
  title: { color: colors.muted, fontSize: 13, fontWeight: '700' },
  valueRow: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  value: { color: colors.text, fontSize: 28, fontWeight: '900', letterSpacing: -0.5, fontVariant: ['tabular-nums'] },
  caption: { flexShrink: 1, color: colors.muted, fontSize: 13 },
  range: { width: 260 },
});
