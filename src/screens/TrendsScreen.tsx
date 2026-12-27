import React, { useEffect, useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { ColourButton } from '../components/ColourButton';
import { Icon } from '../components/Icon';
import { RangeControl } from '../components/RangeControl';
import { ScreenHeader } from '../components/ScreenHeader';
import { TrendCard } from '../components/TrendCard';
import { useDailyHistory } from '../hooks/DailyHistoryProvider';
import { colors, radii, s } from '../utils/theme';
import { rangeStart, TREND_METRICS, TrendMetric, TrendRange } from '../utils/trends';

interface Props {
  onOpenSettings: () => void;
  onOpenWorkouts: () => void;
  onOpenTrend: (metric: TrendMetric, range: TrendRange) => void;
}

export function TrendsScreen({ onOpenSettings, onOpenWorkouts, onOpenTrend }: Props) {
  const { points, today, loading, loadingOlder, refreshing, refresh, loadBackTo } = useDailyHistory();
  const [range, setRange] = useState<TrendRange>('month');

  useEffect(() => {
    loadBackTo(range === 'all' ? 'all' : rangeStart(range, today, today));
  }, [range, today, loadBackTo]);

  return (
    <ScrollView
      style={styles.container}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.accent} />}
    >
      <ScreenHeader title="Trends" onOpenSettings={onOpenSettings}>
        <ColourButton use="charts" />
      </ScreenHeader>
      <View style={styles.body}>
        <RangeControl range={range} onChange={setRange} />
        <TouchableOpacity style={styles.workouts} onPress={onOpenWorkouts} activeOpacity={0.8} accessibilityRole="button" accessibilityLabel="All workouts">
          <Icon name="barbell-outline" size={18} color={colors.text} />
          <Text style={styles.workoutsText}>All workouts</Text>
          <Icon name="chevron-forward" size={16} color={colors.faint} />
        </TouchableOpacity>
        {loading ? (
          <ActivityIndicator color={colors.text} style={styles.loading} />
        ) : (
          <>
            {loadingOlder && <Text style={styles.older}>Loading older days…</Text>}
            {TREND_METRICS.map(metric => (
              <TrendCard
                key={metric.key}
                metric={metric}
                range={range}
                points={points}
                today={today}
                onOpen={() => onOpenTrend(metric, range)}
              />
            ))}
          </>
        )}
        <View style={{ height: s.xl }} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  body: { paddingHorizontal: s.md },
  workouts: {
    flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.card,
    borderRadius: radii.md, padding: 14, marginVertical: 12,
  },
  workoutsText: { flex: 1, color: colors.text, fontSize: 15, fontWeight: '700' },
  loading: { marginTop: s.xl * 2 },
  older: { color: colors.muted, fontSize: 13, textAlign: 'center', marginBottom: 12 },
});
