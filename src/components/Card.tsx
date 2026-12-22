import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, radii, s } from '../utils/theme';

export function Card({ title, note, children }: { title?: string; note?: string; children: React.ReactNode }) {
  return (
    <View style={styles.card}>
      {title ? <Text style={styles.title} accessibilityRole="header">{title}</Text> : null}
      {note ? <Text style={styles.note}>{note}</Text> : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radii.lg, padding: s.md, marginHorizontal: s.md, marginBottom: 12 },
  title: { color: colors.text, fontSize: 17, fontWeight: '800', letterSpacing: -0.2 },
  note: { color: colors.muted, fontSize: 13, lineHeight: 18, marginTop: 2 },
});
