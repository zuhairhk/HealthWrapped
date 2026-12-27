import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useDailyLog } from '../hooks/DailyLogProvider';
import { activeHabits, canAddHabit, MAX_HABIT_LENGTH, MAX_HABITS, SUGGESTIONS } from '../utils/habits';
import { lightTap } from '../utils/haptics';
import { colors, radii, s } from '../utils/theme';
import { Card } from './Card';
import { Icon } from './Icon';
import { Ideas } from './Ideas';
import { Sheet } from './Sheet';
import { TextEntry } from './TextEntry';

// The highlighted habits are the saved answer, so there is nothing to confirm
export function BedtimeHabits({ date }: { date: string }) {
  const { habits, nightLog, ready, tickNight, add, remove } = useDailyLog();
  const [editing, setEditing] = useState(false);
  if (!ready) return null;

  const current = activeHabits(habits, 'night', date);
  const done = nightLog[date] ?? [];
  const full = current.length >= MAX_HABITS;
  const canAdd = (label: string) => canAddHabit(habits, 'night', label, date);

  return (
    <Card title="Before bed last night" action={current.length > 0 ? { label: 'Edit', onPress: () => setEditing(true) } : undefined}>
      <View style={styles.grid}>
        {current.map(h => {
          const on = done.includes(h.id);
          return (
            <TouchableOpacity
              key={h.id}
              style={[styles.habit, on && styles.on]}
              onPress={() => { lightTap(); tickNight(h.id, date); }}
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

      <Sheet title="Bedtime habits" visible={editing} onClose={() => setEditing(false)}>
        <TextEntry
          placeholder={full ? 'Remove one to add another' : 'Type a bedtime habit'}
          maxLength={MAX_HABIT_LENGTH}
          canAdd={canAdd}
          onAdd={label => add('night', label, date)}
          addLabel="Add habit"
          disabled={full}
        />
        {current.length > 0 && (
          <View style={styles.list}>
            {current.map((h, i) => (
              <View key={h.id} style={[styles.row, i > 0 && styles.divider]}>
                <Text style={styles.rowLabel}>{h.label}</Text>
                <TouchableOpacity onPress={() => remove(h.id, date)} hitSlop={12} accessibilityRole="button" accessibilityLabel={`Remove ${h.label}`}>
                  <Icon name="remove-circle-outline" size={22} color={colors.red} />
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}
        {!full && <Ideas labels={SUGGESTIONS.night.filter(canAdd)} onAdd={label => add('night', label, date)} />}
      </Sheet>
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
  list: { backgroundColor: colors.card, borderRadius: radii.md, paddingHorizontal: s.md, marginVertical: s.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: s.md, minHeight: 52, paddingVertical: 8 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  rowLabel: { flex: 1, color: colors.text, fontSize: 16, fontWeight: '600' },
});
