import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useDailyLog } from '../hooks/DailyLogProvider';
import { buildHeatmap, HeatDay } from '../utils/habits';
import { parseLocalDate } from '../utils/localDate';
import { colors } from '../utils/theme';

const WEEKS = 17;
const GAP = 3;
const LEVEL_COLORS = ['#E3E3DC', '#E8F2AE', '#CDE14A', '#9DB41E', '#667805'];

const longDate = (key: string) =>
  parseLocalDate(key).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

const summary = (day: HeatDay) => (day.total > 0 ? `${day.done} of ${day.total} done` : 'Not tracked');

export function HabitHeatmap({ today }: { today: string }) {
  const { habits, logs } = useDailyLog();
  const [picked, setPicked] = useState<string | null>(null);
  const [width, setWidth] = useState(0);

  const weeks = useMemo(() => buildHeatmap(habits, logs.day, today, WEEKS), [habits, logs.day, today]);
  const cell = Math.max(0, (width - GAP * (WEEKS - 1)) / WEEKS);
  const pickedDay = weeks.flat().find(d => d?.date === picked);

  return (
    <View style={styles.wrap}>
      <View style={styles.grid} onLayout={e => setWidth(e.nativeEvent.layout.width)}>
        {width > 0 && weeks.map((week, w) => (
          <View key={w} style={{ gap: GAP }}>
            {week.map((day, d) => {
              const size = { width: cell, height: cell, borderRadius: cell * 0.25 };
              if (!day) return <View key={d} style={size} />;
              return (
                <TouchableOpacity
                  key={d}
                  onPress={() => setPicked(picked === day.date ? null : day.date)}
                  activeOpacity={0.6}
                  style={[
                    size,
                    day.total > 0 ? { backgroundColor: LEVEL_COLORS[day.level] } : styles.untracked,
                    picked === day.date && styles.picked,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`${longDate(day.date)}. ${summary(day)}`}
                />
              );
            })}
          </View>
        ))}
      </View>
      <View style={styles.footer}>
        <Text style={styles.caption}>
          {pickedDay ? `${longDate(pickedDay.date)}: ${summary(pickedDay)}` : 'Habits done each day'}
        </Text>
        <View style={styles.swatches}>
          {LEVEL_COLORS.map(c => <View key={c} style={[styles.swatch, { backgroundColor: c }]} />)}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: 16 },
  grid: { flexDirection: 'row', gap: GAP, minHeight: 120 },
  untracked: { borderWidth: 1, borderColor: colors.border },
  picked: { borderWidth: 2, borderColor: colors.text },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 },
  caption: { color: colors.muted, fontSize: 13, lineHeight: 18 },
  swatches: { flexDirection: 'row', gap: 3 },
  swatch: { width: 11, height: 11, borderRadius: 3 },
});
