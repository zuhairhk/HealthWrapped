import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { PeriodSummary } from '../types/health';
import { colors, radii, s } from '../utils/theme';
import { formatNumber } from '../utils/summaryCalculations';
import { Icon } from './Icon';

interface Props {
  summary: PeriodSummary;
  grid?: boolean; // vertical 2-column grid instead of horizontal scroll
}

interface CardData {
  icon: string;
  tint: string;
  value: string;
  label: string;
}

function shortDate(dateStr: string): string {
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function HighlightCarousel({ summary, grid = false }: Props) {
  const cards: CardData[] = [];

  if (summary.bestStepDay && summary.bestStepDay.steps > 0) {
    cards.push({
      icon: 'trophy-outline',
      tint: colors.orange,
      value: formatNumber(summary.bestStepDay.steps),
      label: `Best day · ${shortDate(summary.bestStepDay.date)}`,
    });
  }

  if (summary.longestWorkout && summary.longestWorkout.duration > 0) {
    const w = summary.longestWorkout;
    cards.push({
      icon: 'barbell-outline',
      tint: colors.accent,
      value: `${w.duration} min`,
      label: `Longest · ${w.type}`,
    });
  }

  if (summary.totalActiveCalories > 0) {
    cards.push({
      icon: 'flame-outline',
      tint: colors.red,
      value: formatNumber(summary.totalActiveCalories),
      label: 'Total calories',
    });
  }

  if (summary.avgSleepHours !== null && summary.avgSleepHours > 0) {
    cards.push({
      icon: 'moon-outline',
      tint: colors.purple,
      value: `${summary.avgSleepHours.toFixed(1)}h`,
      label: 'Avg sleep',
    });
  }

  if (summary.totalDistanceKm > 0) {
    cards.push({
      icon: 'navigate-outline',
      tint: colors.teal,
      value: `${summary.totalDistanceKm.toFixed(1)} km`,
      label: 'Total distance',
    });
  }

  if (summary.avgRestingHR !== null && summary.avgRestingHR > 0) {
    cards.push({
      icon: 'heart-outline',
      tint: colors.red,
      value: `${summary.avgRestingHR}`,
      label: 'Resting HR (bpm)',
    });
  }

  if (cards.length === 0) return null;

  const renderCard = (card: CardData, idx: number, gridStyle: boolean) => (
    <View key={idx} style={[styles.card, gridStyle && styles.gridCard]}>
      <View style={styles.iconChip}>
        <Icon name={card.icon} size={15} color={colors.text} />
      </View>
      <Text style={styles.cardValue} numberOfLines={1} adjustsFontSizeToFit>
        {card.value}
      </Text>
      <Text style={styles.cardLabel} numberOfLines={2}>
        {card.label}
      </Text>
    </View>
  );

  return (
    <View style={styles.wrapper}>
      <Text style={styles.sectionTitle}>Highlights</Text>
      {grid ? (
        <View style={styles.grid}>
          {cards.map((c, i) => renderCard(c, i, true))}
        </View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.scroll}
        >
          {cards.map((c, i) => renderCard(c, i, false))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: s.md,
  },
  sectionTitle: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginHorizontal: s.md,
    marginBottom: s.sm,
  },
  scroll: {
    paddingHorizontal: s.md,
    gap: s.sm,
    paddingRight: s.lg,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: s.sm,
    paddingHorizontal: s.md,
  },
  gridCard: {
    width: '48%',
    flexGrow: 1,
  },
  card: {
    width: 128,
    height: 112,
    backgroundColor: colors.card,
    borderRadius: radii.md,
    padding: s.md,
    justifyContent: 'space-between',
  },
  iconChip: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: colors.voltDim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardValue: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '700',
  },
  cardLabel: {
    color: colors.muted,
    fontSize: 11,
    lineHeight: 14,
  },
});
