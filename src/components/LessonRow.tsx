import React from 'react';
import { StyleSheet, Text, TouchableOpacity } from 'react-native';
import { Lesson } from '../utils/lessons';
import { colors } from '../utils/theme';
import { Icon } from './Icon';

export function LessonRow({ lesson, onPress }: { lesson: Lesson; onPress: () => void }) {
  return (
    <TouchableOpacity style={styles.row} onPress={onPress} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel={lesson.title}>
      <Icon name={lesson.icon} size={20} color={colors.text} />
      <Text style={styles.title}>{lesson.title}</Text>
      <Icon name="chevron-forward" size={16} color={colors.faint} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48, marginTop: 6 },
  title: { flex: 1, color: colors.text, fontSize: 15, fontWeight: '600', lineHeight: 20 },
});
