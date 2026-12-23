import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, s } from '../utils/theme';
import { Icon } from './Icon';

interface Props {
  onClose: () => void;
  onBack?: () => void; // set when there is a page underneath in the same sheet
  children: React.ReactNode;
}

export function SheetPage({ onClose, onBack, children }: Props) {
  const insets = useSafeAreaInsets();
  const label = onBack ? 'Back' : 'Close';
  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <TouchableOpacity onPress={onBack ?? onClose} style={styles.back} hitSlop={8} accessibilityRole="button" accessibilityLabel={label}>
        <Icon name={onBack ? 'chevron-back' : 'chevron-down'} size={20} color={colors.text} />
        <Text style={styles.backText}>{label}</Text>
      </TouchableOpacity>
      <View style={styles.page}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  back: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6, paddingHorizontal: s.md, paddingVertical: 12 },
  backText: { color: colors.text, fontSize: 16, fontWeight: '600' },
  page: { flex: 1 },
});
