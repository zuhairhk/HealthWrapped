import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Advice } from '../utils/advice';
import { colors, radii, s } from '../utils/theme';
import { Icon } from './Icon';

export function AdviceCard({ advice }: { advice: Advice }) {
  return (
    <View style={styles.card}>
      <Icon name={advice.icon} size={22} color={colors.text} />
      <View style={styles.body}>
        <Text style={styles.title}>{advice.title}</Text>
        <Text style={styles.text}>{advice.text}</Text>
      </View>
    </View>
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
});
