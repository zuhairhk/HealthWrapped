import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Advice } from '../utils/advice';
import { LessonId } from '../utils/lessons';
import { colors, radii, s } from '../utils/theme';
import { Icon } from './Icon';

export function AdviceCard({ advice, onOpenLesson }: { advice: Advice; onOpenLesson: (id: LessonId) => void }) {
  const { lesson } = advice;
  return (
    <TouchableOpacity
      style={styles.card}
      onPress={lesson && (() => onOpenLesson(lesson))}
      disabled={!lesson}
      activeOpacity={0.8}
      accessibilityRole={lesson ? 'button' : 'text'}
      accessibilityLabel={`${advice.title}. ${advice.text}`}
      accessibilityHint={lesson && 'Opens the science behind this'}
    >
      <Icon name={advice.icon} size={22} color={colors.text} />
      <View style={styles.body}>
        <Text style={styles.title}>{advice.title}</Text>
        <Text style={styles.text}>{advice.text}</Text>
        {lesson && <Text style={styles.why}>Why it matters</Text>}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row', gap: 14, backgroundColor: colors.voltDim, borderRadius: radii.lg,
    padding: s.md, marginHorizontal: s.md, marginBottom: 12,
  },
  body: { flex: 1 },
  title: { color: colors.text, fontSize: 16, fontWeight: '800' },
  text: { color: colors.text, fontSize: 14, lineHeight: 20, marginTop: 2 },
  why: { color: colors.text, fontSize: 14, fontWeight: '700', textDecorationLine: 'underline', marginTop: 8 },
});
