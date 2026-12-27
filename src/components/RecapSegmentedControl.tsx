import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { RecapPeriod } from '../types/health';
import { colors, s } from '../utils/theme';

interface Props {
  period: RecapPeriod;
  onChange: (period: RecapPeriod) => void;
}

const OPTIONS: { key: RecapPeriod; label: string }[] = [
  { key: 'week', label: 'Week' },
  { key: 'month', label: 'Month' },
  { key: 'year', label: 'Year' },
];

export function RecapSegmentedControl({ period, onChange }: Props) {
  return (
    <View style={styles.container}>
      {OPTIONS.map(opt => {
        const selected = opt.key === period;
        return (
          <TouchableOpacity
            key={opt.key}
            style={[styles.option, selected && styles.optionSelected]}
            onPress={() => onChange(opt.key)}
            activeOpacity={0.7}
          >
            <Text style={[styles.label, selected && styles.labelSelected]}>
              {opt.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: colors.accentDim,
    borderRadius: 12,
    padding: 3,
    marginHorizontal: s.md,
    marginBottom: s.sm,
  },
  option: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 10,
  },
  optionSelected: {
    backgroundColor: colors.text,
  },
  label: {
    color: colors.muted,
    fontSize: 14,
    fontWeight: '600',
  },
  labelSelected: {
    color: colors.textOnDark,
    fontWeight: '800',
  },
});
