import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { colors, radii, s } from '../utils/theme';

interface Props {
  title?: string;
  action?: { label: string; onPress: () => void };
  controls?: React.ReactNode; // beside the title
  children: React.ReactNode;
}

export function Card({ title, action, controls, children }: Props) {
  return (
    <View style={styles.card}>
      {title ? (
        <View style={styles.header}>
          <Text style={styles.title} accessibilityRole="header">{title}</Text>
          {controls}
          {action && (
            <TouchableOpacity onPress={action.onPress} hitSlop={12} accessibilityRole="button" accessibilityLabel={`${action.label} ${title}`}>
              <Text style={styles.action}>{action.label}</Text>
            </TouchableOpacity>
          )}
        </View>
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: radii.lg, padding: s.md, marginHorizontal: s.md, marginBottom: 12 },
  header: { flexDirection: 'row', alignItems: 'center', gap: s.md },
  title: { flex: 1, color: colors.text, fontSize: 17, fontWeight: '800', letterSpacing: -0.2 },
  action: { color: colors.muted, fontSize: 15, fontWeight: '600' },
});
