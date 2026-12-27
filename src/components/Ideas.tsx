import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { colors } from '../utils/theme';
import { Icon } from './Icon';

export function Ideas({ labels, onAdd }: { labels: string[]; onAdd: (label: string) => void }) {
  return (
    <View style={styles.ideas}>
      {labels.map(label => (
        <TouchableOpacity key={label} style={styles.idea} onPress={() => onAdd(label)} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel={`Add ${label}`}>
          <Icon name="add" size={16} color={colors.text} />
          <Text style={styles.text}>{label}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  ideas: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  idea: {
    flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 44, backgroundColor: colors.card, borderRadius: 22,
    borderWidth: 1, borderColor: colors.border, paddingLeft: 12, paddingRight: 16,
  },
  text: { color: colors.text, fontSize: 14, fontWeight: '600' },
});
