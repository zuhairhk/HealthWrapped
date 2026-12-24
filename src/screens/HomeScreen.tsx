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
import { useDailyHistory } from '../hooks/DailyHistoryProvider';
import { useRecapData } from '../hooks/useRecapData';
import { getSettings, DEFAULT_STEP_GOALS } from '../utils/storage';
import { colors, s } from '../utils/theme';
import { HabitCheckIn } from '../components/HabitCheckIn';
import { ScreenHeader } from '../components/ScreenHeader';
import { TodayStepsCard } from '../components/TodayStepsCard';
import { RecapSegmentedControl } from '../components/RecapSegmentedControl';
import { HeroRecapCard } from '../components/HeroRecapCard';
import { InsightCard } from '../components/InsightCard';
import { HighlightCarousel } from '../components/HighlightCarousel';
import { Icon } from '../components/Icon';

interface Props {
  onOpenSettings: () => void;
  settingsVersion: number; // bumps when Settings closes, so edited goals show
}

export function HomeScreen({ onOpenSettings, settingsVersion }: Props) {
  const [period, setPeriod] = useState<RecapPeriod>('week');
  const [year, setYear] = useState(new Date().getFullYear());
  const [showInsights, setShowInsights] = useState(false);
  const [stepGoals, setStepGoals] = useState<StepGoals>(DEFAULT_STEP_GOALS);

  const { points, focusDay, loading, refreshing, error, refresh } = useDailyHistory();
  const periodSummary = useRecapData(period, year);

  useEffect(() => {
    getSettings().then(st => setStepGoals(st.stepGoals));
  }, [settingsVersion]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.accent} size="large" />
        <Text style={styles.loadingText}>Loading your data…</Text>
      </View>
    );
  }

  if (error && points.length === 0) {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>{error}</Text>
        <TouchableOpacity onPress={refresh} style={styles.retryBtn}>
          <Text style={styles.retryText}>Try again</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const currentYear = new Date().getFullYear();
  const { insights } = periodSummary;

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
      <ScreenHeader title={periodSummary.label} subtitle={periodSummary.dateRangeLabel} onOpenSettings={onOpenSettings}>
        {period === 'year' && (
          <View style={styles.years}>
            <TouchableOpacity onPress={() => setYear(year - 1)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Previous year">
              <Icon name="chevron-back" size={20} color={colors.text} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setYear(year + 1)}
              disabled={year >= currentYear}
              hitSlop={10}
              accessibilityRole="button"
              accessibilityLabel="Next year"
            >
              <Icon name="chevron-forward" size={20} color={year >= currentYear ? colors.faint : colors.text} />
            </TouchableOpacity>
          </View>
        )}
      </ScreenHeader>
      <RecapSegmentedControl period={period} onChange={setPeriod} />
      <HeroRecapCard summary={periodSummary} stepGoal={stepGoals[period]} />
      <HabitCheckIn kind="day" date={focusDay} />
      <TodayStepsCard />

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
  scroll: {},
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
    color: colors.textOnDark,
    fontWeight: '600',
    fontSize: 15,
  },
  years: { flexDirection: 'row', gap: s.md },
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
