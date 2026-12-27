import React, { useState } from 'react';
import { StyleSheet, TextInput, TouchableOpacity, View } from 'react-native';
import { colors, radii, s } from '../utils/theme';
import { Icon } from './Icon';

interface Props {
  placeholder: string;
  maxLength: number;
  canAdd: (text: string) => boolean;
  onAdd: (text: string) => void;
  addLabel: string;
  disabled?: boolean;
  background?: string;
}

// A field with an add button that clears itself for the next one
export function TextEntry({ placeholder, maxLength, canAdd, onAdd, addLabel, disabled, background = colors.card }: Props) {
  const [text, setText] = useState('');
  const ok = !disabled && canAdd(text);
  const submit = (value: string) => {
    if (!canAdd(value)) return;
    onAdd(value);
    setText('');
  };
  return (
    <View style={styles.entry}>
      <TextInput
        style={[styles.input, { backgroundColor: background }]}
        value={text}
        onChangeText={setText}
        // Return can arrive before the last letter reaches `text`
        onSubmitEditing={e => submit(e.nativeEvent.text)}
        submitBehavior="blurAndSubmit"
        editable={!disabled}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        maxLength={maxLength}
        returnKeyType="done"
        accessibilityLabel={placeholder}
      />
      <TouchableOpacity
        style={[styles.add, !ok && styles.addOff]}
        onPress={() => submit(text)}
        disabled={!ok}
        accessibilityRole="button"
        accessibilityLabel={addLabel}
      >
        <Icon name="add" size={24} color={ok ? colors.volt : colors.faint} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  entry: { flexDirection: 'row', gap: 8 },
  input: { flex: 1, height: 52, borderRadius: radii.md, paddingHorizontal: s.md, color: colors.text, fontSize: 16 },
  add: { width: 52, height: 52, borderRadius: radii.md, backgroundColor: colors.ink, alignItems: 'center', justifyContent: 'center' },
  addOff: { backgroundColor: colors.accentDim },
});
