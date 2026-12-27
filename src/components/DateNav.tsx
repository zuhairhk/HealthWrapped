import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { colors } from '../utils/theme';
import { Icon } from './Icon';

interface Props {
  label: string;
  onBack: () => void;
  onForward?: () => void; // leave out when there is nothing later
  unit: string;           // read aloud: "Previous week"
  labelWidth?: number;    // fits the longest label, so the arrows never move
}

export function DateNav({ label, onBack, onForward, unit, labelWidth = 96 }: Props) {
  return (
    <View style={styles.row}>
      <TouchableOpacity onPress={onBack} style={styles.arrow} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Previous ${unit}`}>
        <Icon name="chevron-back" size={18} color={colors.text} />
      </TouchableOpacity>
      <Text style={[styles.label, { width: labelWidth }]} numberOfLines={1} adjustsFontSizeToFit>{label}</Text>
      <TouchableOpacity
        onPress={onForward}
        disabled={!onForward}
        style={styles.arrow}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={`Next ${unit}`}
        accessibilityState={{ disabled: !onForward }}
      >
        <Icon name="chevron-forward" size={18} color={onForward ? colors.text : '#CFCFC9'} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  arrow: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  label: { color: colors.text, fontSize: 14, fontWeight: '700', textAlign: 'center' },
});
