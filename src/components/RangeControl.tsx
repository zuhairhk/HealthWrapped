import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { TREND_RANGES, TrendRange } from '../utils/trends';
import { colors } from '../utils/theme';

const NAMES: Record<TrendRange, string> = {
  week: 'Past week', month: 'Past month', quarter: 'Past 3 months', year: 'Past year', all: 'All time',
};

export function RangeControl({ range, onChange }: { range: TrendRange; onChange: (r: TrendRange) => void }) {
  return (
    <View style={styles.row}>
      {TREND_RANGES.map(({ key, label }) => {
        const on = key === range;
        return (
          <TouchableOpacity
            key={key}
            style={[styles.option, on && styles.on]}
            onPress={() => onChange(key)}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={NAMES[key]}
            accessibilityState={{ selected: on }}
          >
            <Text style={[styles.text, on && styles.textOn]}>{label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', backgroundColor: colors.accentDim, borderRadius: 12, padding: 3 },
  option: { flex: 1, minWidth: 44, paddingVertical: 8, alignItems: 'center', borderRadius: 10 },
  on: { backgroundColor: colors.text },
  text: { color: colors.muted, fontSize: 13, fontWeight: '600' },
  textOn: { color: colors.textOnDark, fontWeight: '800' },
});
