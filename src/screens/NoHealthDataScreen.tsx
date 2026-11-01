import React from 'react';
import {
  ActivityIndicator,
  Linking,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { colors, s } from '../utils/theme';
import { Icon } from '../components/Icon';

interface Props {
  checking: boolean;
  onCheckAgain: () => void;
  onContinue: () => void;
}

const STEPS = [
  'Open the Settings app',
  'Go to Privacy & Security, then Health',
  'Tap Tempo, then Turn On All',
];

// Also covers a brand new iPhone with nothing recorded yet, so the copy can't
// claim access was denied. iOS doesn't tell apps which of the two it is.
export function NoHealthDataScreen({ checking, onCheckAgain, onContinue }: Props) {
  return (
    <View style={styles.container}>
      <View style={styles.body}>
        <View style={styles.iconChip}>
          <Icon name="heart-outline" size={24} color={colors.text} />
        </View>
        <Text style={styles.headline}>No health data yet</Text>
        <Text style={styles.subtitle}>
          Tempo can't see anything from Apple Health. If you skipped access, here's how to turn it on.
        </Text>

        <View style={styles.steps}>
          {STEPS.map((step, i) => (
            <View key={step} style={styles.step}>
              <View style={styles.stepNumber}>
                <Text style={styles.stepNumberText}>{i + 1}</Text>
              </View>
              <Text style={styles.stepText}>{step}</Text>
            </View>
          ))}
        </View>
      </View>

      <View style={styles.bottom}>
        <TouchableOpacity
          style={styles.cta}
          onPress={() => Linking.openSettings()}
          activeOpacity={0.85}
        >
          <Text style={styles.ctaText}>Open Settings</Text>
          <Icon name="arrow-forward" size={18} color={colors.volt} />
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.secondary}
          onPress={onCheckAgain}
          disabled={checking}
          activeOpacity={0.7}
        >
          {checking ? (
            <ActivityIndicator color={colors.text} />
          ) : (
            <Text style={styles.secondaryText}>Check again</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity onPress={onContinue} hitSlop={8} activeOpacity={0.7}>
          <Text style={styles.skipText}>Continue anyway</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
    paddingHorizontal: s.lg,
  },
  body: {
    flex: 1,
    justifyContent: 'center',
  },
  iconChip: {
    width: 52,
    height: 52,
    borderRadius: 16,
    backgroundColor: colors.volt,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: s.lg,
  },
  headline: {
    color: colors.text,
    fontSize: 40,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: -1.5,
    lineHeight: 44,
    marginBottom: s.md,
  },
  subtitle: {
    color: colors.muted,
    fontSize: 16,
    lineHeight: 23,
    marginBottom: s.lg,
  },
  steps: {
    gap: s.md,
  },
  step: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  stepNumber: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumberText: {
    color: colors.text,
    fontSize: 13,
    fontWeight: '800',
  },
  stepText: {
    flex: 1,
    color: colors.text,
    fontSize: 15,
    fontWeight: '600',
    lineHeight: 21,
  },
  bottom: {
    alignItems: 'stretch',
    paddingBottom: s.lg,
  },
  cta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: colors.text,
    borderRadius: 50,
    paddingVertical: 17,
  },
  ctaText: {
    color: colors.textOnDark,
    fontSize: 17,
    fontWeight: '800',
  },
  secondary: {
    alignItems: 'center',
    justifyContent: 'center',
    height: 52,
    marginTop: s.sm,
  },
  secondaryText: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
  },
  skipText: {
    color: colors.faint,
    fontSize: 13,
    textAlign: 'center',
    paddingTop: s.xs,
  },
});
