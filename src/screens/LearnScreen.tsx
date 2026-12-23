import React, { useState } from 'react';
import { Linking, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Card } from '../components/Card';
import { Icon } from '../components/Icon';
import { LessonRow } from '../components/LessonRow';
import { SheetPage } from '../components/SheetPage';
import { useDailyHistory } from '../hooks/DailyHistoryProvider';
import { LESSONS, Lesson, LessonId, lessonById, yourNights } from '../utils/lessons';
import { colors, radii, s } from '../utils/theme';

const GROUPS: { key: Lesson['group']; title: string }[] = [
  { key: 'why', title: 'What sleep does for you' },
  { key: 'how', title: 'What helps you sleep' },
];

// One lesson, or the full list with lessons opening on top of it
export function LearnScreen({ initial, onClose }: { initial: LessonId | null; onClose: () => void }) {
  const [open, setOpen] = useState<LessonId | null>(initial);
  const fromList = initial === null;

  return (
    <SheetPage onClose={onClose} onBack={fromList && open ? () => setOpen(null) : undefined}>
      {/* Stays mounted under an open lesson, so going back keeps your place */}
      {fromList && <View style={open ? styles.hidden : styles.fill}><LessonList onOpen={setOpen} /></View>}
      {open && <LessonPage key={open} lesson={lessonById(open)} />}
    </SheetPage>
  );
}

function LessonList({ onOpen }: { onOpen: (id: LessonId) => void }) {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + s.lg }} showsVerticalScrollIndicator={false}>
      <Text style={styles.screenTitle} accessibilityRole="header">The science of sleep</Text>
      {GROUPS.map(g => (
        <Card key={g.key} title={g.title}>
          {LESSONS.filter(l => l.group === g.key).map(l => <LessonRow key={l.id} lesson={l} onPress={() => onOpen(l.id)} />)}
        </Card>
      ))}
      <Text style={styles.footer}>
        For general information, not medical advice. If you often sleep badly or feel sleepy in the day, talk to a doctor.
      </Text>
    </ScrollView>
  );
}

function LessonPage({ lesson }: { lesson: Lesson }) {
  const insets = useSafeAreaInsets();
  const { points, focusDay } = useDailyHistory();
  const yours = yourNights(lesson.id, points, focusDay);
  const { study } = lesson;

  return (
    <ScrollView contentContainerStyle={[styles.page, { paddingBottom: insets.bottom + s.lg }]} showsVerticalScrollIndicator={false}>
      <Text style={styles.title} accessibilityRole="header">{lesson.title}</Text>

      {yours && (
        <View style={styles.yours}>
          <Text style={styles.yoursLabel}>Your nights</Text>
          <Text style={styles.yoursText}>{yours}</Text>
        </View>
      )}

      {lesson.body.map(p => <Text key={p} style={styles.body}>{p}</Text>)}

      <View style={styles.tip}>
        <Text style={styles.tipLabel}>Try this</Text>
        <Text style={styles.tipText}>{lesson.tip}</Text>
      </View>

      <Text style={styles.heading}>How sure is this?</Text>
      <Text style={styles.limits}>{lesson.limits}</Text>

      <TouchableOpacity
        style={styles.study}
        onPress={() => Linking.openURL(study.url)}
        activeOpacity={0.7}
        accessibilityRole="link"
        accessibilityLabel={`${study.kind}${study.people ? `, ${study.people}` : ''}. ${study.cite}. Opens a summary on PubMed.`}
      >
        <View style={styles.fill}>
          <Text style={styles.studyKind}>{study.kind}{study.people ? `, ${study.people}` : ''}</Text>
          <Text style={styles.studyCite}>{study.cite}</Text>
        </View>
        <Icon name="open-outline" size={18} color={colors.text} />
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  hidden: { display: 'none' },
  screenTitle: { color: colors.text, fontSize: 28, fontWeight: '900', letterSpacing: -0.6, paddingHorizontal: s.md, paddingTop: s.sm, paddingBottom: s.md },
  footer: { color: colors.muted, fontSize: 13, lineHeight: 19, paddingHorizontal: s.md, marginTop: 4 },
  page: { paddingHorizontal: 20, paddingTop: s.sm },
  title: { color: colors.text, fontSize: 30, fontWeight: '900', letterSpacing: -0.8, lineHeight: 35, marginBottom: 20 },
  yours: { backgroundColor: colors.ink, borderRadius: radii.lg, padding: 20, marginBottom: 20 },
  yoursLabel: { color: 'rgba(255,255,255,0.65)', fontSize: 14, fontWeight: '600' },
  yoursText: { color: colors.textOnDark, fontSize: 19, fontWeight: '700', lineHeight: 26, marginTop: 4 },
  body: { color: colors.text, fontSize: 17, lineHeight: 26, marginBottom: 14 },
  tip: { backgroundColor: colors.voltDim, borderRadius: radii.lg, padding: 20, marginTop: 6, marginBottom: s.lg },
  tipLabel: { color: colors.text, fontSize: 14, fontWeight: '800' },
  tipText: { color: colors.text, fontSize: 17, lineHeight: 25, marginTop: 4 },
  heading: { color: colors.text, fontSize: 17, fontWeight: '800', letterSpacing: -0.2 },
  limits: { color: colors.muted, fontSize: 15, lineHeight: 22, marginTop: 4 },
  study: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, borderRadius: radii.md, padding: s.md, marginTop: s.md },
  studyKind: { color: colors.text, fontSize: 15, fontWeight: '700' },
  studyCite: { color: colors.muted, fontSize: 13, lineHeight: 18, marginTop: 2 },
});
