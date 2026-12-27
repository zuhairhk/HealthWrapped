import React, { useMemo, useState } from 'react';
import { Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useDailyLog } from '../hooks/DailyLogProvider';
import { colourFor } from '../utils/colours';
import { gridDates, Habit, HabitStatus, habitStreaks, STATUSES } from '../utils/habits';
import { lightTap } from '../utils/haptics';
import { dayLabel } from '../utils/localDate';
import { colors, radii } from '../utils/theme';
import { Card } from './Card';
import { Icon } from './Icon';

const COLUMNS = 10;
const GAP = 5;
const MISSED = '#D9D9D3';
const NAMES: Record<HabitStatus, string> = { done: 'Done', partial: 'Partial', missed: 'Missed' };

const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`;

interface Props {
  habit: Habit;
  date: string; // the day being filled in
  today: string;
  onPick: (date: string) => void;
}

export function HabitCard({ habit, date, today, onPick }: Props) {
  const { dayLog, colours, markDay, remove } = useDailyLog();
  const [width, setWidth] = useState(0);

  const { strong, soft } = colourFor(colours.habits);
  const fill: Record<HabitStatus, string> = { done: strong, partial: soft, missed: MISSED };
  const dates = useMemo(() => gridDates(date, today), [date, today]);
  const streaks = useMemo(() => habitStreaks(dayLog, habit.id, today), [dayLog, habit.id, today]);
  const cell = Math.max(0, Math.floor((width - GAP * (COLUMNS - 1)) / COLUMNS));
  const statusOn = (d: string) => dayLog[d]?.[habit.id];

  const confirmRemove = () => {
    Alert.alert(`Remove \u201C${habit.label}\u201D?`, 'Its history goes too. This can\u2019t be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => remove(habit.id, today) },
    ]);
  };

  return (
    <Card title={habit.label} action={{ label: 'Remove', onPress: confirmRemove }}>
      <View style={styles.buttons}>
        {STATUSES.map(status => {
          const on = statusOn(date) === status;
          return (
            <TouchableOpacity
              key={status}
              style={[styles.button, on && { backgroundColor: fill[status], borderColor: fill[status] }]}
              // Tapping the chosen one again clears it
              onPress={() => { lightTap(); markDay(habit.id, date, on ? null : status); }}
              activeOpacity={0.7}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              accessibilityLabel={`${NAMES[status]}, ${habit.label}, ${dayLabel(date, today)}`}
            >
              <View style={styles.mark}>
                {on
                  ? <Icon name="checkmark" size={16} color={status === 'done' ? colors.textOnDark : colors.text} />
                  : <View style={[styles.swatch, { backgroundColor: fill[status] }]} />}
              </View>
              <Text style={[styles.buttonText, on && status === 'done' && styles.onStrong]}>{NAMES[status]}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={styles.grid} onLayout={e => setWidth(e.nativeEvent.layout.width)}>
        {width > 0 && dates.map(d => {
          const status = statusOn(d);
          return (
            <TouchableOpacity
              key={d}
              onPress={() => onPick(d)}
              activeOpacity={0.6}
              hitSlop={GAP / 2}
              style={[
                { width: cell, height: cell, borderRadius: 7 },
                status ? { backgroundColor: fill[status] } : styles.blank,
                d === date && styles.picked,
              ]}
              accessibilityRole="button"
              accessibilityState={{ selected: d === date }}
              accessibilityLabel={`${dayLabel(d, today)}, ${status ? NAMES[status] : 'not filled in'}`}
            />
          );
        })}
      </View>

      <View style={styles.stats}>
        <Text style={styles.stat}>Streak <Text style={styles.value}>{days(streaks.current)}</Text></Text>
        <Text style={styles.stat}>Best <Text style={styles.value}>{days(streaks.best)}</Text></Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  buttons: { flexDirection: 'row', gap: 8, marginTop: 12 },
  button: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, height: 44,
    borderRadius: radii.sm, borderWidth: 1, borderColor: colors.border,
  },
  mark: { width: 16, alignItems: 'center' },
  swatch: { width: 12, height: 12, borderRadius: 4 },
  buttonText: { color: colors.text, fontSize: 14, fontWeight: '700' },
  onStrong: { color: colors.textOnDark },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP, marginTop: 14, minHeight: 120 },
  blank: { borderWidth: 1, borderColor: colors.border },
  picked: { borderWidth: 2, borderColor: colors.text },
  stats: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 14 },
  stat: { color: colors.muted, fontSize: 13 },
  value: { color: colors.text, fontWeight: '800', fontVariant: ['tabular-nums'] },
});
