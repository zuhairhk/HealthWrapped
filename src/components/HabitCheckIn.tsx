import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useDailyLog } from '../hooks/DailyLogProvider';
import { HabitId } from '../types/health';
import { HABITS } from '../utils/habits';
import { colors, radii } from '../utils/theme';
import { Card } from './Card';
import { Icon } from './Icon';

let Haptics: any = null;
try { Haptics = require('react-native-haptic-feedback').default; } catch {}

// The highlighted habits are the saved answer, so there is nothing to confirm
export function HabitCheckIn({ date }: { date: string }) {
  const { log, hiddenHabits, setHabits } = useDailyLog();
  const habits = HABITS.filter(h => !hiddenHabits.includes(h.id));
  if (habits.length === 0) return null;

  const done = log[date] ?? [];

  const toggle = (id: HabitId) => {
    try { Haptics?.trigger('impactLight', { enableVibrateFallback: false }); } catch {}
    setHabits(date, done.includes(id) ? done.filter(h => h !== id) : [...done, id]);
  };

  return (
    <Card title="Before bed last night">
      <View style={styles.grid}>
        {habits.map(h => {
          const on = done.includes(h.id);
          return (
            <TouchableOpacity
              key={h.id}
              style={[styles.habit, on && styles.on]}
              onPress={() => toggle(h.id)}
              activeOpacity={0.7}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              accessibilityLabel={h.label}
            >
              <Icon name={on ? 'checkmark-circle' : h.icon} size={18} color={colors.text} />
              <Text style={styles.label}>{h.label}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  habit: {
    flexBasis: '47%', flexGrow: 1, flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: colors.chip, borderRadius: radii.sm, paddingHorizontal: 12, minHeight: 52,
  },
  on: { backgroundColor: colors.volt },
  label: { flex: 1, color: colors.text, fontSize: 13, fontWeight: '600', lineHeight: 17 },
});
