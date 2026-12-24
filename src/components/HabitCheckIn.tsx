import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useDailyLog } from '../hooks/DailyLogProvider';
import { activeHabits, Habit, HabitKind } from '../utils/habits';
import { colors, radii } from '../utils/theme';
import { Card } from './Card';
import { HabitEditor } from './HabitEditor';
import { HabitHeatmap } from './HabitHeatmap';
import { Icon } from './Icon';

let Haptics: any = null;
try { Haptics = require('react-native-haptic-feedback').default; } catch {}

const TITLES: Record<HabitKind, string> = { day: 'Daily habits', night: 'Before bed last night' };

// The highlighted habits are the saved answer, so there is nothing to confirm
export function HabitCheckIn({ kind, date }: { kind: HabitKind; date: string }) {
  const { habits, logs, ready, toggle } = useDailyLog();
  const [editing, setEditing] = useState(false);
  if (!ready) return null;

  const current = activeHabits(habits, kind, date);
  const done = logs[kind][date] ?? [];

  const tick = (habit: Habit) => {
    try { Haptics?.trigger('impactLight', { enableVibrateFallback: false }); } catch {}
    toggle(habit, date);
  };

  return (
    <Card title={TITLES[kind]} action={current.length > 0 ? { label: 'Edit', onPress: () => setEditing(true) } : undefined}>
      <View style={styles.grid}>
        {current.map(h => {
          const on = done.includes(h.id);
          return (
            <TouchableOpacity
              key={h.id}
              style={[styles.habit, on && styles.on]}
              onPress={() => tick(h)}
              activeOpacity={0.7}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on }}
              accessibilityLabel={h.label}
            >
              <Icon name={on ? 'checkmark-circle' : 'ellipse-outline'} size={20} color={on ? colors.text : colors.faint} />
              <Text style={styles.label} numberOfLines={2}>{h.label}</Text>
            </TouchableOpacity>
          );
        })}
        {current.length === 0 && (
          <TouchableOpacity style={styles.habit} onPress={() => setEditing(true)} activeOpacity={0.7} accessibilityRole="button">
            <Icon name="add" size={20} color={colors.text} />
            <Text style={styles.label}>Add a habit</Text>
          </TouchableOpacity>
        )}
      </View>
      {kind === 'day' && current.length > 0 && <HabitHeatmap today={date} />}
      <HabitEditor kind={kind} date={date} visible={editing} onClose={() => setEditing(false)} />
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
