import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Card } from '../components/Card';
import { ColourButton } from '../components/ColourButton';
import { DateNav } from '../components/DateNav';
import { HabitCard } from '../components/HabitCard';
import { Ideas } from '../components/Ideas';
import { ScreenHeader } from '../components/ScreenHeader';
import { TextEntry } from '../components/TextEntry';
import { useDailyHistory } from '../hooks/DailyHistoryProvider';
import { useDailyLog } from '../hooks/DailyLogProvider';
import { activeHabits, canAddHabit, MAX_HABIT_LENGTH, MAX_HABITS, SUGGESTIONS } from '../utils/habits';
import { addDays, dayLabel } from '../utils/localDate';
import { colors, s } from '../utils/theme';

export function HabitsScreen({ onOpenSettings }: { onOpenSettings: () => void }) {
  const { today, focusDay } = useDailyHistory();
  const { habits, ready, add } = useDailyLog();
  const [picked, setPicked] = useState<string | null>(null);

  useEffect(() => { setPicked(null); }, [today]);

  if (!ready) return null;
  const date = picked ?? focusDay;
  const current = activeHabits(habits, 'day', today);
  const canAdd = (label: string) => canAddHabit(habits, 'day', label, today);
  const addDaily = (label: string) => add('day', label, today);

  return (
    <ScrollView
      style={styles.container}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      stickyHeaderIndices={current.length > 0 ? [1] : undefined}
    >
      <ScreenHeader title="Habits" onOpenSettings={onOpenSettings}>
        <ColourButton use="habits" />
      </ScreenHeader>
      {/* Stays on screen, so it is always clear which day is being filled in */}
      {current.length > 0 && (
        <View style={styles.day}>
          <DateNav
            label={dayLabel(date, today)}
            unit="day"
            onBack={() => setPicked(addDays(date, -1))}
            onForward={date < today ? () => setPicked(addDays(date, 1)) : undefined}
          />
        </View>
      )}
      {current.map(h => <HabitCard key={h.id} habit={h} date={date} today={today} onPick={setPicked} />)}
      {current.length < MAX_HABITS && (
        <Card
          title={current.length === 0 ? 'Add your first habit' : 'New habit'}
          controls={current.length > 0 && <Text style={styles.count}>{current.length} of {MAX_HABITS}</Text>}
        >
          <View style={[styles.entry, current.length === 0 && styles.aboveIdeas]}>
            <TextEntry
              placeholder="Name a habit"
              maxLength={MAX_HABIT_LENGTH}
              canAdd={canAdd}
              onAdd={addDaily}
              addLabel="Add habit"
              background={colors.chip}
            />
          </View>
          {current.length === 0 && <Ideas labels={SUGGESTIONS.day} onAdd={addDaily} />}
        </Card>
      )}
      <View style={{ height: s.xl }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  day: { alignItems: 'center', backgroundColor: colors.bg, paddingBottom: 10 },
  entry: { marginTop: 12 },
  aboveIdeas: { marginBottom: 12 },
  count: { color: colors.muted, fontSize: 13 },
});
