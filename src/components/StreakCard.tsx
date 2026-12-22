import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useDailyHistory } from '../hooks/DailyHistoryProvider';
import { useDailyLog } from '../hooks/DailyLogProvider';
import { buildHeatmap, HeatDay, visitStreak } from '../utils/activity';
import { parseLocalDate } from '../utils/localDate';
import { colors } from '../utils/theme';
import { Card } from './Card';
import { Icon } from './Icon';

const WEEKS = 17;
const GAP = 3;
const LEVEL_COLORS = ['#E3E3DC', '#DCEB8A', '#B9D22A', '#6F8206'];

function reasons(day: HeatDay): string {
  if (!day.hasData) return 'Nothing recorded';
  const parts = [day.sleptWell && 'slept well', day.hitSteps && 'hit your steps', day.trained && 'trained'].filter(Boolean);
  if (parts.length === 0) return 'A quiet day';
  const text = parts.join(', ');
  return text[0].toUpperCase() + text.slice(1);
}

const longDate = (key: string) =>
  parseLocalDate(key).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });

export function StreakCard({ dailyStepGoal }: { dailyStepGoal: number }) {
  const { points, today } = useDailyHistory();
  const { openDays } = useDailyLog();
  const [picked, setPicked] = useState<HeatDay | null>(null);
  const [width, setWidth] = useState(0);

  const weeks = useMemo(() => buildHeatmap(points, today, dailyStepGoal, WEEKS), [points, today, dailyStepGoal]);
  const streak = useMemo(() => visitStreak(openDays, today), [openDays, today]);
  const cell = Math.max(0, (width - GAP * (WEEKS - 1)) / WEEKS);

  return (
    <Card>
      <View style={styles.header}>
        <Icon name="flame" size={22} color={colors.text} />
        <Text style={styles.streak}>{streak.current} day streak</Text>
        {streak.longest > streak.current && <Text style={styles.best}>Best {streak.longest}</Text>}
      </View>

      <View style={styles.grid} onLayout={e => setWidth(e.nativeEvent.layout.width)}>
        {width > 0 && weeks.map((week, w) => (
          <View key={w} style={{ gap: GAP }}>
            {week.map((day, d) => {
              const size = { width: cell, height: cell, borderRadius: cell * 0.25 };
              if (!day) return <View key={d} style={size} />;
              return (
                <TouchableOpacity
                  key={d}
                  onPress={() => setPicked(picked?.date === day.date ? null : day)}
                  activeOpacity={0.6}
                  style={[
                    size,
                    day.hasData ? { backgroundColor: LEVEL_COLORS[day.level] } : styles.noData,
                    picked?.date === day.date && styles.picked,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={`${longDate(day.date)}. ${reasons(day)}`}
                />
              );
            })}
          </View>
        ))}
      </View>

      {picked ? (
        <Text style={[styles.caption, styles.pickedCaption]}><Text style={styles.captionBold}>{longDate(picked.date)}</Text>  {reasons(picked)}</Text>
      ) : (
        <View style={styles.legend}>
          <Text style={styles.caption}>Darker: slept well, hit steps, trained</Text>
          <View style={styles.swatches}>
            {LEVEL_COLORS.map(c => <View key={c} style={[styles.swatch, { backgroundColor: c }]} />)}
          </View>
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 14 },
  streak: { flex: 1, color: colors.text, fontSize: 20, fontWeight: '900', letterSpacing: -0.3 },
  best: { color: colors.muted, fontSize: 13, fontWeight: '600' },
  grid: { flexDirection: 'row', gap: GAP, minHeight: 120 },
  noData: { borderWidth: 1, borderColor: colors.border },
  picked: { borderWidth: 2, borderColor: colors.text },
  legend: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 },
  caption: { color: colors.muted, fontSize: 13, lineHeight: 18 },
  pickedCaption: { marginTop: 12 },
  captionBold: { color: colors.text, fontWeight: '700' },
  swatches: { flexDirection: 'row', gap: 3 },
  swatch: { width: 11, height: 11, borderRadius: 3 },
});
