import React from 'react';
import { ActivityIndicator, Alert, Linking, RefreshControl, ScrollView, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { AdviceCard } from '../components/AdviceCard';
import { Card } from '../components/Card';
import { LessonRow } from '../components/LessonRow';
import { HabitCheckIn } from '../components/HabitCheckIn';
import { Icon } from '../components/Icon';
import { ScreenHeader } from '../components/ScreenHeader';
import { SleepScoreCard } from '../components/SleepScoreCard';
import { hasStages, StageChart } from '../components/StageChart';
import { TrendCard } from '../components/TrendCard';
import { useDailyHistory } from '../hooks/DailyHistoryProvider';
import { useDailyLog } from '../hooks/DailyLogProvider';
import { useLastNight } from '../hooks/useLastNight';
import { requestReminderPermission } from '../services/reminderService';
import { ReminderSettings } from '../types/health';
import { describeHabit } from '../utils/habits';
import { LessonId, lessonOfTheDay } from '../utils/lessons';
import { dayNumber } from '../utils/localDate';
import { SleepNight } from '../utils/sleep';
import { colors, radii, s } from '../utils/theme';
import { SLEEP_HOURS_METRIC, SLEEP_SCORE_METRIC, TrendMetric, TrendRange } from '../utils/trends';

interface Props {
  onOpenSettings: () => void;
  onOpenTrend: (metric: TrendMetric, range: TrendRange) => void;
  onOpenStages: (night: SleepNight) => void;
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

export function SleepScreen({ onOpenSettings, onOpenTrend, onOpenStages, onOpenLesson }: Props) {
  const { points, today, loading, refreshing, refresh } = useDailyHistory();
  const { reminders, setReminder } = useDailyLog();
  const { date, night, stages, parts, recovery, advice, links } = useLastNight();

  // The score and advice cards link to these already
  const daily = lessonOfTheDay(dayNumber(date), ['duration', 'regularity', 'interruptions', ...(advice.lesson ? [advice.lesson] : [])]);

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
          <AdviceCard advice={advice} onOpenLesson={onOpenLesson} />
          <HabitCheckIn kind="night" date={date} />
          {links.length > 0 && (
            <Card title="What goes with your best nights">
              {links.map(l => (
                <View key={l.habit.id} style={styles.link}>
                  <Icon name={describeHabit(l.habit).icon} size={18} color={colors.text} />
                  <Text style={styles.linkText}>{l.habit.label}</Text>
                  <Text style={styles.linkScore}>{l.withScore}</Text>
                  <Text style={styles.linkOther}>vs {l.withoutScore}</Text>
                </View>
              ))}
              <Text style={styles.small}>Average score on nights with and without each habit. A link, not proof of a cause.</Text>
            </Card>
          )}
          <View style={styles.trends}>
            {[SLEEP_SCORE_METRIC, SLEEP_HOURS_METRIC].map(metric => (
              <TrendCard key={metric.key} metric={metric} range="month" points={points} today={today} onOpen={() => onOpenTrend(metric, 'month')} />
            ))}
          </View>
          <Card title="Why sleep matters">
            <LessonRow lesson={daily} onPress={() => onOpenLesson(daily.id)} />
            <TouchableOpacity onPress={() => onOpenLesson(null)} style={styles.all} hitSlop={8} accessibilityRole="button">
              <Text style={styles.allText}>See all the science</Text>
            </TouchableOpacity>
          </Card>
          {hasStages(stages) && (
            <TouchableOpacity
              style={styles.stages}
              onPress={() => onOpenStages(stages)}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Sleep stages. Opens full screen."
            >
              <View style={styles.stagesHeader}>
                <Icon name="pulse-outline" size={15} color={colors.text} />
                <Text style={styles.stagesTitle}>Sleep stages</Text>
                <Icon name="expand-outline" size={15} color={colors.faint} />
              </View>
              <StageChart night={stages} />
            </TouchableOpacity>
          )}

          <Card title="Reminders">
            {REMINDERS.map(r => (
              <ToggleRow key={r.key} label={r.label} note={r.note} value={reminders[r.key]} onChange={on => toggleReminder(r.key, on)} />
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
  stages: { backgroundColor: colors.card, borderRadius: radii.lg, padding: s.md, marginHorizontal: s.md, marginBottom: 12 },
  stagesHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stagesTitle: { flex: 1, color: colors.text, fontSize: 15, fontWeight: '800' },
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
