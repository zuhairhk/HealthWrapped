import DateTimePicker from '@react-native-community/datetimepicker';
import React, { useState } from 'react';
import { Alert, Linking, StyleSheet, Switch, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useDailyHistory } from '../hooks/DailyHistoryProvider';
import { useDailyLog } from '../hooks/DailyLogProvider';
import { requestReminderPermission } from '../services/reminderService';
import { Reminder } from '../types/health';
import { MAX_REMINDER_LENGTH, MAX_REMINDERS, presetFor, REMINDER_PRESETS, reminderTime, usualTimes } from '../utils/reminders';
import { formatClockMinutes } from '../utils/summaryCalculations';
import { colors, radii, s } from '../utils/theme';
import { Card } from './Card';
import { Icon } from './Icon';
import { Sheet } from './Sheet';

const DEFAULT_TIME = 20 * 60;

async function allowed(): Promise<boolean> {
  if (await requestReminderPermission()) return true;
  Alert.alert('Notifications are off', 'Turn them on for Tempo in Settings to get reminders.', [
    { text: 'Not now', style: 'cancel' },
    { text: 'Open Settings', onPress: () => Linking.openSettings() },
  ]);
  return false;
}

function TimeWheel({ minutes, onChange }: { minutes: number; onChange: (minutes: number) => void }) {
  return (
    <DateTimePicker
      mode="time"
      display="spinner"
      style={styles.wheel}
      themeVariant="light"
      locale="en-US"
      // Any day without a clock change will do
      value={new Date(2026, 0, 15, Math.floor(minutes / 60), minutes % 60)}
      onValueChange={(_, d) => onChange(d.getHours() * 60 + d.getMinutes())}
    />
  );
}

function NameField({ value, onChange }: { value: string; onChange: (text: string) => void }) {
  return (
    <TextInput
      style={styles.input}
      value={value}
      onChangeText={onChange}
      placeholder="Remind me to…"
      placeholderTextColor={colors.muted}
      maxLength={MAX_REMINDER_LENGTH}
      returnKeyType="done"
      accessibilityLabel="Reminder"
    />
  );
}

function NewReminder({ onClose }: { onClose: () => void }) {
  const { reminders, keepReminder } = useDailyLog();
  const [label, setLabel] = useState('');
  const [time, setTime] = useState(DEFAULT_TIME);
  const ready = label.trim() !== '';

  const add = async (reminder: Reminder) => {
    if (!(await allowed())) return;
    keepReminder(reminder);
    onClose();
  };
  const presets = REMINDER_PRESETS.filter(p => !reminders.some(r => r.id === p.id));

  return (
    <Sheet title="New reminder" closeLabel="Cancel" visible onClose={onClose}>
      {presets.length > 0 && (
        <View style={styles.list}>
          {presets.map(({ follows, ...preset }, i) => (
            <TouchableOpacity key={preset.id} style={[styles.row, i > 0 && styles.divider]} onPress={() => add(preset)} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel={`Add ${preset.label}`}>
              <Text style={styles.label}>{preset.label}</Text>
              <Icon name="add" size={20} color={colors.text} />
            </TouchableOpacity>
          ))}
        </View>
      )}
      {presets.length > 0 && <Text style={styles.section}>Your own</Text>}
      <NameField value={label} onChange={setLabel} />
      <TimeWheel minutes={time} onChange={setTime} />
      <TouchableOpacity
        style={[styles.button, !ready && styles.buttonOff]}
        onPress={() => add({ id: `own-${Date.now()}`, label: label.trim(), time })}
        disabled={!ready}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityState={{ disabled: !ready }}
      >
        <Text style={[styles.buttonText, !ready && styles.buttonTextOff]}>Add reminder</Text>
      </TouchableOpacity>
    </Sheet>
  );
}

function EditReminder({ reminder, usual, onClose }: { reminder: Reminder; usual: { bedtime: number; wake: number }; onClose: () => void }) {
  const { keepReminder, removeReminder } = useDailyLog();
  const [draft, setDraft] = useState(reminder);
  const preset = presetFor(reminder.id);

  const change = (next: Reminder) => {
    setDraft(next);
    if (next.label.trim() !== '') keepReminder({ ...next, label: next.label.trim() });
  };

  return (
    <Sheet title={preset?.label ?? 'Reminder'} visible onClose={onClose}>
      {!preset && <NameField value={draft.label} onChange={label => change({ ...draft, label })} />}
      {preset?.follows && (
        <View style={[styles.list, styles.row]}>
          <Text style={styles.label}>{preset.follows}</Text>
          <Switch
            value={draft.time == null}
            onValueChange={on => change({ ...draft, time: on ? null : reminderTime(draft, usual) })}
            style={styles.switch}
            trackColor={{ true: colors.text }}
            accessibilityLabel={preset.follows}
          />
        </View>
      )}
      {draft.time != null && <TimeWheel minutes={draft.time} onChange={time => change({ ...draft, time })} />}
      <TouchableOpacity style={styles.remove} onPress={() => { removeReminder(reminder.id); onClose(); }} activeOpacity={0.7} accessibilityRole="button">
        <Text style={styles.removeText}>Remove reminder</Text>
      </TouchableOpacity>
    </Sheet>
  );
}

export function Reminders() {
  const { points } = useDailyHistory();
  const { reminders } = useDailyLog();
  const [open, setOpen] = useState<Reminder | 'new' | null>(null);
  const usual = usualTimes(points);
  const close = () => setOpen(null);

  return (
    <Card title="Reminders">
      {reminders.map(r => (
        <TouchableOpacity key={r.id} style={styles.item} onPress={() => setOpen(r)} activeOpacity={0.7} accessibilityRole="button" accessibilityHint="Change or remove">
          <Text style={styles.label} numberOfLines={2}>{r.label}</Text>
          <Text style={styles.time}>{formatClockMinutes(reminderTime(r, usual))}</Text>
          <Icon name="chevron-forward" size={16} color={colors.faint} />
        </TouchableOpacity>
      ))}
      {reminders.length < MAX_REMINDERS && (
        <TouchableOpacity style={styles.item} onPress={() => setOpen('new')} activeOpacity={0.7} accessibilityRole="button">
          <Icon name="add" size={20} color={colors.text} />
          <Text style={styles.label}>Add a reminder</Text>
        </TouchableOpacity>
      )}
      {open === 'new' && <NewReminder onClose={close} />}
      {open && open !== 'new' && <EditReminder reminder={open} usual={usual} onClose={close} />}
    </Card>
  );
}

const styles = StyleSheet.create({
  item: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, marginTop: 6 },
  label: { flex: 1, color: colors.text, fontSize: 15, fontWeight: '600' },
  time: { color: colors.muted, fontSize: 15, fontVariant: ['tabular-nums'] },
  list: { backgroundColor: colors.card, borderRadius: radii.md, paddingHorizontal: s.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: s.md, minHeight: 52 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  section: { color: colors.muted, fontSize: 14, fontWeight: '700', marginTop: s.lg, marginBottom: 10 },
  input: { height: 52, backgroundColor: colors.card, borderRadius: radii.md, paddingHorizontal: s.md, color: colors.text, fontSize: 16 },
  switch: { alignSelf: 'center' }, // it sits at the top of the row otherwise
  wheel: { alignSelf: 'center' },
  button: { height: 52, borderRadius: radii.md, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  buttonOff: { backgroundColor: colors.accentDim },
  buttonText: { color: colors.volt, fontSize: 16, fontWeight: '800' },
  buttonTextOff: { color: colors.faint },
  remove: { alignSelf: 'center', padding: s.md, marginTop: s.sm },
  removeText: { color: colors.red, fontSize: 16, fontWeight: '600' },
});
