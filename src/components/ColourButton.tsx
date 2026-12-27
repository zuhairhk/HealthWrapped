import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useDailyLog } from '../hooks/DailyLogProvider';
import { COLOURS } from '../utils/colours';
import { colors, radii, s } from '../utils/theme';
import { Icon } from './Icon';
import { Sheet } from './Sheet';

const TITLES = { habits: 'Habit colour', charts: 'Graph colour' };

export function ColourButton({ use }: { use: 'habits' | 'charts' }) {
  const { colours, setColour } = useDailyLog();
  const [open, setOpen] = useState(false);
  return (
    <>
      <TouchableOpacity onPress={() => setOpen(true)} style={styles.button} activeOpacity={0.7} hitSlop={8} accessibilityRole="button" accessibilityLabel={TITLES[use]}>
        <Icon name="color-palette-outline" size={22} color={colors.text} />
      </TouchableOpacity>
      <Sheet title={TITLES[use]} visible={open} onClose={() => setOpen(false)}>
        <View style={styles.list}>
          {COLOURS.map((c, i) => {
            const on = colours[use] === c.id;
            return (
              <TouchableOpacity
                key={c.id}
                style={[styles.row, i > 0 && styles.divider]}
                onPress={() => setColour(use, c.id)}
                activeOpacity={0.7}
                accessibilityRole="radio"
                accessibilityLabel={c.name}
                accessibilityState={{ checked: on }}
              >
                <View style={[styles.dot, { backgroundColor: c.strong }]} />
                {use === 'habits' && <View style={[styles.dot, styles.second, { backgroundColor: c.soft }]} />}
                <Text style={styles.name}>{c.name}</Text>
                {on && <Icon name="checkmark" size={20} color={colors.text} />}
              </TouchableOpacity>
            );
          })}
        </View>
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({
  button: { padding: 4 },
  list: { backgroundColor: colors.card, borderRadius: radii.md, paddingHorizontal: s.md },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 52 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  dot: { width: 22, height: 22, borderRadius: 11 },
  second: { marginLeft: 6 },
  name: { flex: 1, marginLeft: 14, color: colors.text, fontSize: 16, fontWeight: '600' },
});
