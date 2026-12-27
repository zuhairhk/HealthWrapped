import React from 'react';
import { Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { colors, s } from '../utils/theme';

interface Props {
  title: string;
  visible: boolean;
  onClose: () => void;
  closeLabel?: string;
  children: React.ReactNode;
}

export function Sheet({ title, visible, onClose, closeLabel = 'Done', children }: Props) {
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <ScrollView
        style={styles.sheet}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
      >
        <View style={styles.header}>
          <Text style={styles.title} accessibilityRole="header">{title}</Text>
          <TouchableOpacity onPress={onClose} hitSlop={12} accessibilityRole="button">
            <Text style={styles.done}>{closeLabel}</Text>
          </TouchableOpacity>
        </View>
        {children}
      </ScrollView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheet: { flex: 1, backgroundColor: colors.bg },
  content: { padding: s.md, paddingTop: s.lg, paddingBottom: s.xl * 2 },
  header: { flexDirection: 'row', alignItems: 'baseline', gap: 10, marginBottom: s.lg },
  title: { flex: 1, color: colors.text, fontSize: 24, fontWeight: '900', letterSpacing: -0.5 },
  done: { color: colors.text, fontSize: 16, fontWeight: '700' },
});
