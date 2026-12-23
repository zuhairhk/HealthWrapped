import React from 'react';
import { ActivityIndicator, Alert, Linking, RefreshControl, ScrollView, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { AdviceCard } from '../components/AdviceCard';
import { Card } from '../components/Card';
import { LessonRow } from '../components/LessonRow';
import { HabitCheckIn } from '../components/HabitCheckIn';
import { Icon } from '../components/Icon';
import { ScreenHeader } from '../components/ScreenHeader';
import { SleepScoreCard } from '../components/SleepScoreCard';
import { StageChart } from '../components/StageChart';
import { TrendCard } from '../components/TrendCard';
import { useDailyHistory } from '../hooks/DailyHistoryProvider';
import { useDailyLog } from '../hooks/DailyLogProvider';
import { useLastNight } from '../hooks/useLastNight';
import { requestReminderPermission } from '../services/reminderService';
import { ReminderSettings } from '../types/health';
import { HABITS, MIN_LINK_NIGHTS } from '../utils/habits';
import { LessonId, lessonById, lessonOfTheDay } from '../utils/lessons';
import { dayNumber } from '../utils/localDate';
import { colors, s } from '../utils/theme';
import { SLEEP_HOURS_METRIC, SLEEP_SCORE_METRIC, TrendMetric, TrendRange } from '../utils/trends';

interface Props {
  onOpenSettings: () => void;
  onOpenTrend: (metric: TrendMetric, range: TrendRange) => void;
  onOpenLesson: (id: LessonId | null) => void; // null opens the full list
}

const REMINDERS: { key: keyof ReminderSettings; label: string; note: string }[] = [
  { key: 'morningScore', label: 'Morning Sleep Score', note: 'Shortly after you usually wake up' },
  { key: 'windDown', label: 'Wind down', note: '45 minutes before your usual bedtime' },
  { key: 'caffeine', label: 'Last call for caffeine', note: 'Every day at 11:45 AM' },
];

function ToggleRow({ label, note, value, onChange }: { label: string; note?: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={styles.toggle}>
      <View style={styles.toggleText}>
        <Text style={styles.toggleLabel}>{label}</Text>
        {note ? <Text style={styles.toggleNote}>{note}</Text> : null}
      </View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: colors.text }} accessibilityLabel={label} />
    </View>
  );
}

export function SleepScreen({ onOpenSettings, onOpenTrend, onOpenLesson }: Props) {
  const { points, today, loading, refreshing, refresh } = useDailyHistory();
  const { reminders, setReminder, hiddenHabits, setHabitHidden } = useDailyLog();
  const { date, night, stages, parts, recovery, advice, links } = useLastNight();

  // The score, stages and advice cards link to these already
  const daily = lessonOfTheDay(dayNumber(date), ['duration', 'regularity', 'interruptions', 'memory', advice.lesson]);

  const toggleReminder = async (key: keyof ReminderSettings, on: boolean) => {
    if (on && !(await requestReminderPermission())) {
      Alert.alert('Notifications are off', 'Turn them on for Tempo in Settings to get reminders.', [
        { text: 'Not now', style: 'cancel' },
        { text: 'Open Settings', onPress: () => Linking.openSettings() },
      ]);
      return;
    }
    setReminder(key, on);
  };

  return (
    <ScrollView
      style={styles.container}
      showsVerticalScrollIndicator={false}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.accent} />}
    >
      <ScreenHeader title="Sleep" onOpenSettings={onOpenSettings} />
      {loading ? (
        <ActivityIndicator color={colors.text} style={styles.loading} />
      ) : (
        <>
          <SleepScoreCard night={night} recovery={recovery} parts={parts} onOpenLesson={onOpenLesson} />
          {stages && night?.sleepScore != null && (
            <Card title="Stages">
              <StageChart night={stages} />
              <LessonRow lesson={lessonById('memory')} onPress={() => onOpenLesson('memory')} />
            </Card>
          )}
          <AdviceCard advice={advice} onOpenLesson={onOpenLesson} />
          <Card title="Why sleep matters">
            <LessonRow lesson={daily} onPress={() => onOpenLesson(daily.id)} />
            <TouchableOpacity onPress={() => onOpenLesson(null)} style={styles.all} hitSlop={8} accessibilityRole="button">
              <Text style={styles.allText}>See all the science</Text>
            </TouchableOpacity>
          </Card>
          <View style={styles.trends}>
            {[SLEEP_SCORE_METRIC, SLEEP_HOURS_METRIC].map(metric => (
              <TrendCard key={metric.key} metric={metric} range="month" points={points} today={today} onOpen={() => onOpenTrend(metric, 'month')} />
            ))}
          </View>
          <HabitCheckIn date={date} />

          <Card title="What goes with your best nights">
            {links.length > 0 ? (
              <>
                {links.map(l => (
                  <View key={l.habit.id} style={styles.link}>
                    <Icon name={l.habit.icon} size={18} color={colors.text} />
                    <Text style={styles.linkText}>{l.habit.label}</Text>
                    <Text style={styles.linkScore}>{l.withScore}</Text>
                    <Text style={styles.linkOther}>vs {l.withoutScore}</Text>
                  </View>
                ))}
                <Text style={styles.small}>Average score on nights with and without each habit. A link, not proof of a cause.</Text>
              </>
            ) : (
              <Text style={styles.small}>
                Keep checking in. A habit appears here once you have at least {MIN_LINK_NIGHTS} nights with it and {MIN_LINK_NIGHTS} without, and the score is clearly higher with it.
              </Text>
            )}
          </Card>

          <Card title="Reminders">
            {REMINDERS.map(r => (
              <ToggleRow key={r.key} label={r.label} note={r.note} value={reminders[r.key]} onChange={on => toggleReminder(r.key, on)} />
            ))}
          </Card>

          <Card title="Habits to track">
            {HABITS.map(h => (
              <ToggleRow key={h.id} label={h.label} value={!hiddenHabits.includes(h.id)} onChange={on => setHabitHidden(h.id, !on)} />
            ))}
          </Card>
          <View style={{ height: s.xl }} />
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  loading: { marginTop: s.xl * 3 },
  trends: { marginHorizontal: s.md },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: s.md, marginTop: 14 },
  toggleText: { flex: 1 },
  toggleLabel: { color: colors.text, fontSize: 15, fontWeight: '600' },
  toggleNote: { color: colors.muted, fontSize: 13, marginTop: 1 },
  all: { alignSelf: 'flex-start', marginTop: 12 },
  allText: { color: colors.text, fontSize: 14, fontWeight: '700', textDecorationLine: 'underline' },
  link: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 14 },
  linkText: { flex: 1, color: colors.text, fontSize: 15, fontWeight: '600' },
  linkScore: { color: colors.text, fontSize: 20, fontWeight: '900', fontVariant: ['tabular-nums'] },
  linkOther: { color: colors.muted, fontSize: 14, fontVariant: ['tabular-nums'] },
  small: { color: colors.muted, fontSize: 13, lineHeight: 19, marginTop: 8 },
});
