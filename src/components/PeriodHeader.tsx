import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { PeriodSummary, RecapPeriod } from '../types/health';
import { colors, s } from '../utils/theme';
import { Icon } from './Icon';

interface Props {
  summary: PeriodSummary;
  period: RecapPeriod;
  year: number;
  onYearChange: (y: number) => void;
  onOpenWrapped: () => void;
}

export function PeriodHeader({ summary, period, year, onYearChange, onOpenWrapped }: Props) {
  const currentYear = new Date().getFullYear();
  return (
    <View style={styles.container}>
      <View style={styles.textBlock}>
        <Text style={styles.title}>{summary.label}</Text>
        <Text style={styles.subtitle}>{summary.dateRangeLabel}</Text>
      </View>
      <View style={styles.rightBlock}>
        {period === 'year' && (
          <View style={styles.yearSelector}>
            <TouchableOpacity onPress={() => onYearChange(year - 1)} style={styles.arrow} hitSlop={8}>
              <Icon name="chevron-back" size={18} color={colors.accent} />
            </TouchableOpacity>
            <Text style={styles.yearText}>{year}</Text>
            <TouchableOpacity
              onPress={() => onYearChange(Math.min(year + 1, currentYear))}
              style={styles.arrow}
              disabled={year >= currentYear}
              hitSlop={8}
            >
              <Icon
                name="chevron-forward"
                size={18}
                color={year >= currentYear ? colors.faint : colors.accent}
              />
            </TouchableOpacity>
          </View>
        )}
        <TouchableOpacity onPress={onOpenWrapped} style={styles.wrappedBtn} activeOpacity={0.7}>
          <Icon name="sparkles" size={13} color={colors.volt} />
          <Text style={styles.wrappedText}>Wrapped</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: s.md,
    paddingTop: s.md,
    paddingBottom: s.md,
  },
  textBlock: {
    flex: 1,
    marginRight: s.sm,
  },
  title: {
    color: colors.text,
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.4,
    lineHeight: 28,
  },
  subtitle: {
    color: colors.faint,
    fontSize: 13,
    marginTop: 2,
  },
  rightBlock: {
    alignItems: 'flex-end',
    gap: s.sm,
  },
  yearSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  arrow: {
    padding: 2,
  },
  yearText: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
    minWidth: 42,
    textAlign: 'center',
  },
  wrappedBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: colors.text,
    borderRadius: 50,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  wrappedText: {
    color: colors.textOnDark,
    fontSize: 13,
    fontWeight: '700',
  },
});
