import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { colors, s } from '../utils/theme';
import { Icon } from './Icon';

interface Props {
  title: string;
  subtitle?: string;
  onOpenSettings: () => void;
  onOpenWrapped?: () => void;
}

export function ScreenHeader({ title, subtitle, onOpenSettings, onOpenWrapped }: Props) {
  return (
    <View style={styles.row}>
      <View style={styles.textBlock}>
        <Text style={styles.title} accessibilityRole="header">{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      {onOpenWrapped && (
        <TouchableOpacity onPress={onOpenWrapped} style={styles.wrapped} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel="Wrapped">
          <Icon name="sparkles" size={13} color={colors.volt} />
          <Text style={styles.wrappedText}>Wrapped</Text>
        </TouchableOpacity>
      )}
      <TouchableOpacity
        onPress={onOpenSettings}
        style={styles.settings}
        activeOpacity={0.7}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel="Settings"
      >
        <Icon name="settings-outline" size={22} color={colors.text} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: s.md, paddingTop: s.sm, paddingBottom: s.md },
  textBlock: { flex: 1 },
  title: { color: colors.text, fontSize: 26, fontWeight: '900', letterSpacing: -0.5 },
  subtitle: { color: colors.muted, fontSize: 13, marginTop: 1 },
  wrapped: {
    flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: colors.text,
    borderRadius: 50, paddingHorizontal: 12, paddingVertical: 8,
  },
  wrappedText: { color: colors.textOnDark, fontSize: 13, fontWeight: '700' },
  settings: { padding: 4 },
});
