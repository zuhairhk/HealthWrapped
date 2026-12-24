import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { colors, s } from '../utils/theme';
import { Icon } from './Icon';

interface Props {
  title: string;
  subtitle?: string;
  onOpenSettings: () => void;
  children?: React.ReactNode; // controls beside the settings button
}

export function ScreenHeader({ title, subtitle, onOpenSettings, children }: Props) {
  return (
    <View style={styles.row}>
      <View style={styles.textBlock}>
        <Text style={styles.title} accessibilityRole="header">{title}</Text>
        {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
      </View>
      {children}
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
  settings: { padding: 4 },
});
