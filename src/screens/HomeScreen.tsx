import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { RecapPeriod, StepGoals } from '../types/health';
import { useRecapData } from '../hooks/useRecapData';
import { getSettings, DEFAULT_STEP_GOALS } from '../utils/storage';
import { colors, s } from '../utils/theme';
import { formatNumber, formatDistance } from '../utils/summaryCalculations';
import { PeriodHeader } from '../components/PeriodHeader';
import { RecapSegmentedControl } from '../components/RecapSegmentedControl';
import { HeroRecapCard } from '../components/HeroRecapCard';
import { MetricTile } from '../components/MetricTile';
import { MiniTrendCard } from '../components/MiniTrendCard';
import { InsightCard } from '../components/InsightCard';
import { HighlightCarousel } from '../components/HighlightCarousel';
import { Icon } from '../components/Icon';

type TrendMetric = 'steps' | 'calories' | 'exercise' | 'sleep' | 'sleepScore';

interface Props {
  onOpenWrapped: () => void;
}

export function HomeScreen({ onOpenWrapped }: Props) {
  const [period, setPeriod] = useState<RecapPeriod>('week');
  const [year, setYear] = useState(new Date().getFullYear());
  const [trendMetric, setTrendMetric] = useState<TrendMetric>('steps');
  const [showInsights, setShowInsights] = useState(false);
  const [stepGoals, setStepGoals] = useState<StepGoals>(DEFAULT_STEP_GOALS);

  useEffect(() => {
    getSettings().then(s => setStepGoals(s.stepGoals));
  }, []);

  const { periodSummary, loading, refreshing, error, refresh } = useRecapData(period, year);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.accent} size="large" />
        <Text style={styles.loadingText}>Loading your data…</Text>
      </View>
    );
  }

  if (error || !periodSummary) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>{error ?? 'No data available'}</Text>
        <TouchableOpacity onPress={refresh} style={styles.retryBtn}>
          <Text style={styles.retryText}>Retry</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const {
    totalSteps,
    avgDailySteps,
    totalDistanceKm,
    totalActiveCalories,
    totalExerciseMinutes,
    totalWorkouts,
    avgSleepHours,
    sleepScore,
    avgRestingHR,
    totalFlights,
    trendBuckets,
    insights,
    stepsChangePercent,
    caloriesChangePercent,
    workoutsChangePercent,
  } = periodSummary;

  return (
    <>
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.scroll}
      contentInsetAdjustmentBehavior="automatic"
      showsVerticalScrollIndicator={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={refresh}
          tintColor={colors.accent}
        />
      }
    >
      <PeriodHeader
        summary={periodSummary}
        period={period}
        year={year}
        onYearChange={setYear}
        onOpenWrapped={onOpenWrapped}
      />

      <RecapSegmentedControl period={period} onChange={setPeriod} />

      <HeroRecapCard summary={periodSummary} stepGoal={stepGoals[period]} />

      {/* Metric tile grid */}
      <View style={styles.tileGrid}>
        <MetricTile
          label="Steps"
          icon="footsteps-outline"
          tint={colors.accent}
          value={formatNumber(totalSteps)}
          contextLine={`avg ${formatNumber(avgDailySteps)}/day`}
          changePercent={stepsChangePercent}
        />
        <MetricTile
          label="Distance"
          icon="navigate-outline"
          tint={colors.teal}
          value={totalDistanceKm.toFixed(1)}
          unit="km"
        />
      </View>
      <View style={styles.tileGrid}>
        <MetricTile
          label="Calories"
          icon="flame-outline"
          tint={colors.red}
          value={formatNumber(totalActiveCalories)}
          unit="kcal"
          changePercent={caloriesChangePercent}
        />
        <MetricTile
          label="Exercise"
          icon="stopwatch-outline"
          tint={colors.orange}
          value={formatNumber(totalExerciseMinutes)}
          unit="min"
          contextLine={`${totalWorkouts} workout${totalWorkouts !== 1 ? 's' : ''}`}
          changePercent={workoutsChangePercent}
        />
      </View>
      <View style={styles.tileGrid}>
        <MetricTile
          label="Avg Sleep"
          icon="moon-outline"
          tint={colors.purple}
          value={avgSleepHours !== null ? avgSleepHours.toFixed(1) : ''}
          unit={avgSleepHours !== null ? 'hrs' : undefined}
          available={avgSleepHours !== null && avgSleepHours > 0}
        />
        <MetricTile
          label="Sleep Score"
          icon="bed-outline"
          value={sleepScore != null ? String(sleepScore) : ''}
          unit={sleepScore != null ? '/ 100' : undefined}
          contextLine={sleepScore != null ? (sleepScore >= 85 ? 'Excellent' : sleepScore >= 70 ? 'Good' : 'Needs work') : undefined}
          available={sleepScore != null}
        />
      </View>
      <View style={styles.tileGrid}>
        <MetricTile
          label="Resting HR"
          icon="heart-outline"
          tint={colors.red}
          value={avgRestingHR !== null ? String(avgRestingHR) : ''}
          unit={avgRestingHR !== null ? 'bpm' : undefined}
          available={avgRestingHR !== null && avgRestingHR > 0}
        />
        <MetricTile
          label="Flights Climbed"
          icon="trending-up-outline"
          value={formatNumber(totalFlights)}
          contextLine="floors of stairs"
          available={totalFlights > 0}
        />
      </View>
      {/* Trend chart */}
      {trendBuckets.length > 0 && (
        <MiniTrendCard
          buckets={trendBuckets}
          metric={trendMetric}
          onMetricChange={setTrendMetric}
        />
      )}

      {/* Insights entry */}
      {insights.length > 0 && (
        <TouchableOpacity
          style={styles.insightsEntry}
          onPress={() => setShowInsights(true)}
          activeOpacity={0.8}
        >
          <View style={styles.insightsEntryIcon}>
            <Icon name="bulb" size={16} color={colors.text} />
          </View>
          <View style={styles.insightsEntryBody}>
            <Text style={styles.insightsEntryTitle}>Your insights</Text>
            <Text style={styles.insightsEntrySub}>
              {insights.length} takeaway{insights.length !== 1 ? 's' : ''} from this {period === 'year' ? 'year' : period === 'month' ? 'month' : 'week'}
            </Text>
          </View>
          <View style={styles.insightsEntryBadge}>
            <Text style={styles.insightsEntryBadgeText}>{insights.length}</Text>
          </View>
          <Icon name="chevron-forward" size={16} color={colors.faint} />
        </TouchableOpacity>
      )}

      <View style={{ height: s.xl * 2 }} />
    </ScrollView>

    {/* Insights + Highlights sheet */}
    <Modal
      visible={showInsights}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={() => setShowInsights(false)}
    >
      <View style={styles.sheet}>
        <View style={styles.sheetHeader}>
          <View>
            <Text style={styles.sheetTitle}>Insights</Text>
            <Text style={styles.sheetSub}>{periodSummary.dateRangeLabel}</Text>
          </View>
          <TouchableOpacity onPress={() => setShowInsights(false)} hitSlop={8}>
            <Text style={styles.sheetDone}>Done</Text>
          </TouchableOpacity>
        </View>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.sheetScroll}>
          {insights.map(insight => (
            <InsightCard key={insight.id} insight={insight} />
          ))}
          <View style={{ height: s.md }} />
          <HighlightCarousel summary={periodSummary} grid />
          <View style={{ height: s.xl }} />
        </ScrollView>
      </View>
    </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  scroll: {
    paddingTop: s.sm,
  },
  center: {
    flex: 1,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    gap: s.md,
    padding: s.lg,
  },
  loadingText: {
    color: colors.muted,
    fontSize: 15,
    marginTop: s.sm,
  },
  errorText: {
    color: colors.muted,
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 22,
  },
  retryBtn: {
    backgroundColor: colors.accent,
    paddingHorizontal: s.lg,
    paddingVertical: s.sm,
    borderRadius: 50,
    marginTop: s.sm,
  },
  retryText: {
    color: colors.text,
    fontWeight: '600',
    fontSize: 15,
  },
  tileGrid: {
    flexDirection: 'row',
    gap: s.sm,
    marginHorizontal: s.md,
    marginBottom: s.sm,
  },
  singleTileRow: {
    // only one real tile, spacer fills other half
  },
  tileSpacer: {
    flex: 1,
  },
  sectionLabel: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginHorizontal: s.md,
    marginTop: s.sm,
    marginBottom: s.sm,
  },
  insightsEntry: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: s.md,
    marginHorizontal: s.md,
    marginTop: s.xs,
  },
  insightsEntryIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: colors.volt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  insightsEntryBody: { flex: 1 },
  insightsEntryTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '800',
  },
  insightsEntrySub: {
    color: colors.muted,
    fontSize: 12,
    marginTop: 1,
  },
  insightsEntryBadge: {
    backgroundColor: colors.text,
    borderRadius: 50,
    minWidth: 22,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  insightsEntryBadgeText: {
    color: colors.volt,
    fontSize: 12,
    fontWeight: '800',
  },
  sheet: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    padding: s.md,
    paddingTop: s.lg,
  },
  sheetTitle: {
    color: colors.text,
    fontSize: 24,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  sheetSub: {
    color: colors.faint,
    fontSize: 13,
    marginTop: 2,
  },
  sheetDone: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
    paddingTop: 6,
  },
  sheetScroll: {
    paddingTop: s.sm,
  },
});
