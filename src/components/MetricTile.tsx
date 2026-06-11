import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radii, s } from '../utils/theme';
import { Icon } from './Icon';

interface Props {
  label: string;
  value: string;
  unit?: string;
  contextLine?: string;
  icon: string;
  tint?: string;
  available?: boolean;
  changePercent?: number | null;
}

export function MetricTile({
  label, value, unit, contextLine, icon, tint = colors.text, available = true, changePercent,
}: Props) {
  const showChange = available && changePercent != null && Number.isFinite(changePercent);
  return (
    <View style={styles.tile}>
      <View style={styles.topRow}>
        <View style={styles.iconChip}>
          <Icon name={icon} size={14} color={colors.text} />
        </View>
        <Text style={styles.label} numberOfLines={1}>{label}</Text>
      </View>
      {available ? (
        <View style={styles.valueRow}>
          <Text style={styles.value} numberOfLines={1} adjustsFontSizeToFit>
            {value}
          </Text>
          {unit ? <Text style={styles.unit}>{unit}</Text> : null}
        </View>
      ) : (
        <Text style={styles.na}>N/A</Text>
      )}
      <View style={styles.footer}>
        {showChange ? (
          <View style={styles.changeRow}>
            <Icon
              name={changePercent! >= 0 ? 'caret-up' : 'caret-down'}
              size={10}
              color={changePercent! >= 0 ? colors.green : colors.red}
            />
            <Text style={[styles.change, { color: changePercent! >= 0 ? colors.green : colors.red }]}>
              {Math.abs(Math.round(changePercent!))}%
            </Text>
            <Text style={styles.changeSuffix}> vs prev</Text>
          </View>
        ) : contextLine ? (
          <Text style={styles.context} numberOfLines={1}>{contextLine}</Text>
        ) : (
          <Text style={styles.context}> </Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: radii.lg,
    padding: s.md,
    minHeight: 108,
    justifyContent: 'space-between',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  iconChip: {
    width: 26,
    height: 26,
    borderRadius: 8,
    backgroundColor: colors.chip,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 12,
    color: colors.muted,
    fontWeight: '600',
    flex: 1,
  },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 4,
  },
  value: {
    fontSize: 28,
    fontWeight: '700',
    color: colors.text,
    letterSpacing: -0.5,
    lineHeight: 32,
  },
  unit: {
    fontSize: 13,
    color: colors.muted,
    marginBottom: 3,
  },
  na: {
    fontSize: 22,
    fontWeight: '600',
    color: colors.faint,
    lineHeight: 32,
  },
  footer: {
    marginTop: 6,
    minHeight: 14,
  },
  changeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  change: {
    fontSize: 12,
    fontWeight: '600',
  },
  changeSuffix: {
    fontSize: 12,
    color: colors.faint,
  },
  context: {
    fontSize: 12,
    color: colors.faint,
  },
});
