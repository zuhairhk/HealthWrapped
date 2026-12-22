import React, { useEffect, useState } from 'react';
import {
  Alert,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { version } from '../../package.json';
import { useDailyLog } from '../hooks/DailyLogProvider';
import { IS_MOCK_MODE } from '../services/healthKitService';
import { StepGoals } from '../types/health';
import { clearCache, getSettings, saveSettings, DEFAULT_STEP_GOALS } from '../utils/storage';
import { colors, s } from '../utils/theme';
import { Icon } from '../components/Icon';

interface Props {
  onResetOnboarding: () => void;
}

function Row({ label, value, onPress, destructive }: { label: string; value?: string; onPress?: () => void; destructive?: boolean }) {
  return (
    <TouchableOpacity style={styles.row} onPress={onPress} disabled={!onPress} activeOpacity={0.7}>
      <Text style={[styles.rowLabel, destructive && { color: colors.red }]}>{label}</Text>
      {value ? <Text style={styles.rowValue}>{value}</Text> : null}
      {onPress ? <Icon name="chevron-forward" size={15} color={colors.faint} /> : null}
    </TouchableOpacity>
  );
}

const GOAL_FIELDS: { key: keyof StepGoals; label: string; hint: string }[] = [
  { key: 'week', label: 'Weekly', hint: 'steps per week' },
  { key: 'month', label: 'Monthly', hint: 'steps per 30 days' },
  { key: 'year', label: 'Yearly', hint: 'steps per year' },
];

function GoalRow({
  label, hint, value, onChange,
}: {
  label: string;
  hint: string;
  value: number;
  onChange: (n: number) => void;
}) {
  const [text, setText] = useState(String(value));

  useEffect(() => { setText(String(value)); }, [value]);

  const commit = () => {
    const n = parseInt(text.replace(/[^0-9]/g, ''), 10);
    if (Number.isFinite(n) && n > 0) {
      onChange(n);
    } else {
      setText(String(value)); // revert invalid input
    }
  };

  return (
    <View style={styles.goalRow}>
      <View style={styles.goalLabelBlock}>
        <Text style={styles.rowLabel}>{label}</Text>
        <Text style={styles.goalHint}>{hint}</Text>
      </View>
      <TextInput
        style={styles.goalInput}
        value={text}
        onChangeText={setText}
        onBlur={commit}
        onSubmitEditing={commit}
        keyboardType="number-pad"
        returnKeyType="done"
        maxLength={9}
        selectTextOnFocus
      />
    </View>
  );
}

export function SettingsScreen({ onResetOnboarding }: Props) {
  const { deleteHistory } = useDailyLog();
  const [goals, setGoals] = useState<StepGoals>(DEFAULT_STEP_GOALS);

  useEffect(() => {
    getSettings().then(st => setGoals(st.stepGoals));
  }, []);

  const updateGoal = async (key: keyof StepGoals, value: number) => {
    const next = { ...goals, [key]: value };
    setGoals(next);
    await saveSettings({ stepGoals: next });
  };

  const resetGoals = async () => {
    setGoals(DEFAULT_STEP_GOALS);
    await saveSettings({ stepGoals: DEFAULT_STEP_GOALS });
  };

  const handleClear = () => {
    Alert.alert('Clear Cache', 'Delete all cached health summaries?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear', style: 'destructive', onPress: async () => { await clearCache(); Alert.alert('Done', 'Cache cleared.'); } },
    ]);
  };

  const handleDeleteHabits = () => {
    Alert.alert('Delete habit history?', 'This removes your check-ins and your streak. It can\'t be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: deleteHistory },
    ]);
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.scroll}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.title}>Settings</Text>

      <Text style={styles.sectionTitle}>Step Goals</Text>
      <View style={styles.card}>
        {GOAL_FIELDS.map(f => (
          <GoalRow
            key={f.key}
            label={f.label}
            hint={f.hint}
            value={goals[f.key]}
            onChange={n => updateGoal(f.key, n)}
          />
        ))}
        <Row label="Reset to defaults" onPress={resetGoals} />
      </View>
      <Text style={styles.goalNote}>
        Goals drive the progress bar on your home screen, and the yearly goal sets the daily step target in your heat map. Pick something that pushes you without burning you out.
      </Text>

      <Text style={styles.sectionTitle}>Data</Text>
      <View style={styles.card}>
        <Row label="Mode" value={IS_MOCK_MODE ? 'Demo (Mock Data)' : 'Live HealthKit'} />
        <Row label="Apple Health Permissions" onPress={() => Linking.openURL('x-apple-health://')} />
        <Row label="Clear Cached Data" onPress={handleClear} destructive />
        <Row label="Delete Habit History" onPress={handleDeleteHabits} destructive />
      </View>

      <Text style={styles.sectionTitle}>How your Sleep Score works</Text>
      <View style={[styles.card, { padding: s.md }]}>
        <Text style={styles.privacy}>
          Up to 50 points for how long you slept (8 hours is full marks), 30 for falling asleep near your usual time, and 20 for staying asleep. If your device doesn't record one of these, the others count for more.
          {'\n\n'}
          This is Tempo's own score, so it can differ from the one in Apple Health. It's a guide to your habits, not medical advice.
        </Text>
      </View>

      <Text style={styles.sectionTitle}>App</Text>
      <View style={styles.card}>
        <Row label="Restart Onboarding" onPress={onResetOnboarding} />
        <Row label="Version" value={version} />
      </View>

      <Text style={styles.sectionTitle}>Privacy</Text>
      <View style={[styles.card, { padding: s.md }]}>
        <Text style={styles.privacy}>
          All health data is read locally from Apple Health and never uploaded, shared, or transmitted. Summaries, habit check-ins and your streak are stored only on your device.
        </Text>
      </View>

      <View style={{ height: s.xl * 2 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  scroll: { paddingHorizontal: s.md },
  title: { color: colors.text, fontSize: 26, fontWeight: '900', letterSpacing: -0.5, marginBottom: s.lg },
  sectionTitle: { color: colors.muted, fontSize: 11, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 1, marginBottom: s.sm, marginTop: s.sm },
  card: { backgroundColor: colors.card, borderRadius: 14, overflow: 'hidden', marginBottom: s.sm },
  row: { flexDirection: 'row', alignItems: 'center', padding: s.md, borderBottomWidth: 1, borderBottomColor: colors.border },
  rowLabel: { flex: 1, color: colors.text, fontSize: 15, fontWeight: '600' },
  rowValue: { color: colors.muted, fontSize: 15 },
  privacy: { color: colors.muted, fontSize: 14, lineHeight: 22 },
  goalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: s.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: s.md,
  },
  goalLabelBlock: { flex: 1 },
  goalHint: { color: colors.faint, fontSize: 12, marginTop: 1 },
  goalInput: {
    backgroundColor: colors.chip,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 9,
    minWidth: 110,
    textAlign: 'right',
    color: colors.text,
    fontSize: 16,
    fontWeight: '800',
  },
  goalNote: {
    color: colors.faint,
    fontSize: 12,
    lineHeight: 17,
    marginBottom: s.md,
    paddingHorizontal: 2,
  },
});
