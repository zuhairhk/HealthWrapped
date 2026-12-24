import React, { useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useDailyLog } from '../hooks/DailyLogProvider';
import { activeHabits, canAddHabit, HabitKind, MAX_HABIT_LENGTH, MAX_HABITS, SUGGESTIONS } from '../utils/habits';
import { colors, radii, s } from '../utils/theme';
import { Icon } from './Icon';

const COPY: Record<HabitKind, { title: string; placeholder: string }> = {
  day: { title: 'Daily habits', placeholder: 'Type a daily habit' },
  night: { title: 'Bedtime habits', placeholder: 'Type a bedtime habit' },
};

interface Props {
  kind: HabitKind;
  date: string;
  visible: boolean;
  onClose: () => void;
}

export function HabitEditor({ kind, date, visible, onClose }: Props) {
  const { habits, add, remove } = useDailyLog();
  const [text, setText] = useState('');

  const current = activeHabits(habits, kind, date);
  const full = current.length >= MAX_HABITS;
  const canAdd = canAddHabit(habits, kind, text, date);
  const ideas = SUGGESTIONS[kind].filter(label => !current.some(h => h.label.toLowerCase() === label.toLowerCase()));

  const submit = (label: string) => {
    if (!canAddHabit(habits, kind, label, date)) return;
    add(kind, label, date);
    setText('');
  };
  const close = () => { setText(''); onClose(); };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
      <ScrollView style={styles.sheet} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Text style={styles.title} accessibilityRole="header">{COPY[kind].title}</Text>
          <Text style={styles.count} accessibilityLabel={`${current.length} of ${MAX_HABITS} habits`}>{current.length} / {MAX_HABITS}</Text>
          <TouchableOpacity onPress={close} hitSlop={12} accessibilityRole="button">
            <Text style={styles.done}>Done</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.entry}>
          <TextInput
            style={styles.input}
            value={text}
            onChangeText={setText}
            // Return can arrive before the last letter reaches `text`
            onSubmitEditing={e => submit(e.nativeEvent.text)}
            submitBehavior="submit"
            editable={!full}
            placeholder={full ? 'Remove one to add another' : COPY[kind].placeholder}
            placeholderTextColor={colors.muted}
            maxLength={MAX_HABIT_LENGTH}
            returnKeyType="done"
            accessibilityLabel={COPY[kind].placeholder}
          />
          <TouchableOpacity
            style={[styles.add, !canAdd && styles.addOff]}
            onPress={() => submit(text)}
            disabled={!canAdd}
            accessibilityRole="button"
            accessibilityLabel="Add habit"
          >
            <Icon name="add" size={24} color={canAdd ? colors.volt : colors.faint} />
          </TouchableOpacity>
        </View>

        {current.length > 0 && (
          <View style={styles.list}>
            {current.map((h, i) => (
              <View key={h.id} style={[styles.row, i > 0 && styles.divider]}>
                <Text style={styles.label}>{h.label}</Text>
                <TouchableOpacity onPress={() => remove(h.id, date)} hitSlop={12} accessibilityRole="button" accessibilityLabel={`Remove ${h.label}`}>
                  <Icon name="remove-circle-outline" size={22} color={colors.red} />
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}

        {!full && ideas.length > 0 && (
          <>
            <Text style={styles.section}>Ideas</Text>
            <View style={styles.ideas}>
              {ideas.map(label => (
                <TouchableOpacity key={label} style={styles.idea} onPress={() => add(kind, label, date)} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel={`Add ${label}`}>
                  <Icon name="add" size={16} color={colors.text} />
                  <Text style={styles.ideaText}>{label}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </>
        )}
      </ScrollView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: colors.bg },
  content: { padding: s.md, paddingTop: s.lg, paddingBottom: s.xl },
  header: { flexDirection: 'row', alignItems: 'baseline', gap: 10, marginBottom: s.lg },
  title: { color: colors.text, fontSize: 24, fontWeight: '900', letterSpacing: -0.5 },
  count: { flex: 1, color: colors.muted, fontSize: 15, fontWeight: '600', fontVariant: ['tabular-nums'] },
  done: { color: colors.text, fontSize: 16, fontWeight: '700' },
  entry: { flexDirection: 'row', gap: 8, marginBottom: s.md },
  input: { flex: 1, height: 52, backgroundColor: colors.card, borderRadius: radii.md, paddingHorizontal: s.md, color: colors.text, fontSize: 16 },
  add: { width: 52, height: 52, borderRadius: radii.md, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  addOff: { backgroundColor: colors.accentDim },
  list: { backgroundColor: colors.card, borderRadius: radii.md, paddingHorizontal: s.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: s.md, minHeight: 52, paddingVertical: 8 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  label: { flex: 1, color: colors.text, fontSize: 16, fontWeight: '600' },
  section: { color: colors.muted, fontSize: 14, fontWeight: '700', marginTop: s.lg, marginBottom: 10 },
  ideas: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  idea: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44, backgroundColor: colors.card, borderRadius: 22, paddingLeft: 12, paddingRight: 16 },
  ideaText: { color: colors.text, fontSize: 14, fontWeight: '600' },
});
