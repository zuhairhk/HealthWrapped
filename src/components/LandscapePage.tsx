import React, { useEffect } from 'react';
import { StatusBar, StyleSheet, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ScreenOrientation from 'expo-screen-orientation';
import { colors, s } from '../utils/theme';
import { Icon } from './Icon';

interface Props {
  header: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
}

// Turns the phone to landscape while open. Not a Modal: those decide their own orientation.
export function LandscapePage({ header, onClose, children }: Props) {
  const insets = useSafeAreaInsets();

  useEffect(() => {
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE).catch(() => {});
    return () => { ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => {}); };
  }, []);

  return (
    <View
      style={[styles.container, {
        paddingTop: Math.max(insets.top, 14),
        paddingBottom: Math.max(insets.bottom, 10),
        paddingLeft: Math.max(insets.left, s.lg),
        paddingRight: Math.max(insets.right, s.lg),
      }]}
      accessibilityViewIsModal
    >
      <StatusBar hidden />
      <View style={styles.header}>
        {header}
        <TouchableOpacity onPress={onClose} style={styles.close} hitSlop={12} accessibilityRole="button" accessibilityLabel="Close">
          <Icon name="close" size={22} color={colors.text} />
        </TouchableOpacity>
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { ...StyleSheet.absoluteFill, backgroundColor: colors.card, zIndex: 20 },
  header: { flexDirection: 'row', alignItems: 'center', gap: s.md, marginBottom: 12 },
  close: { padding: 4 },
});
