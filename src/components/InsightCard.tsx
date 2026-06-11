import React from 'react';
import { StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Insight } from '../types/health';
import { colors, radii, s } from '../utils/theme';
import { Icon } from './Icon';

interface Props {
  insight: Insight;
  style?: ViewStyle;
}

export function InsightCard({ insight, style }: Props) {
  return (
    <View style={[styles.card, style]}>
      <View style={styles.iconChip}>
        <Icon name={insight.icon} size={16} color={colors.text} />
      </View>
      <Text style={styles.text}>{insight.text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radii.md,
    paddingVertical: 12,
    paddingHorizontal: s.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginHorizontal: s.md,
    marginBottom: s.sm,
  },
  iconChip: {
    width: 32,
    height: 32,
    borderRadius: 9,
    backgroundColor: colors.voltDim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    flex: 1,
    color: colors.text,
    fontSize: 14,
    lineHeight: 20,
  },
});
