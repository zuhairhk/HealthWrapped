import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Dimensions,
  Easing,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { requestHealthPermissions } from '../services/healthKitService';
import { saveSettings } from '../utils/storage';
import { colors, radii, s } from '../utils/theme';
import { Icon } from '../components/Icon';

const { width: SCREEN_W } = Dimensions.get('window');

interface Props {
  onComplete: () => void;
}

// Decorative floating stat card (icon + abstract bars, no text)
function FloatCard({
  icon, rotate, anim, delayOffset,
}: {
  icon: string;
  rotate: string;
  anim: Animated.Value;
  delayOffset: number;
}) {
  return (
    <Animated.View
      style={[
        styles.floatCard,
        {
          transform: [
            { rotate },
            {
              translateY: anim.interpolate({
                inputRange: [0, 1],
                outputRange: [40 + delayOffset, 0],
              }),
            },
          ],
          opacity: anim,
        },
      ]}
    >
      <View style={styles.floatIconChip}>
        <Icon name={icon} size={18} color={colors.text} />
      </View>
      <View style={styles.floatBars}>
        <View style={[styles.floatBar, { width: '85%' }]} />
        <View style={[styles.floatBar, { width: '55%' }]} />
        <View style={[styles.floatBar, { width: '70%', backgroundColor: colors.volt }]} />
      </View>
    </Animated.View>
  );
}

export function OnboardingScreen({ onComplete }: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const heroAnim = useRef(new Animated.Value(0)).current;
  const textAnim = useRef(new Animated.Value(0)).current;
  const ctaAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.stagger(180, [
      Animated.timing(heroAnim, {
        toValue: 1,
        duration: 700,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(textAnim, {
        toValue: 1,
        duration: 600,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(ctaAnim, {
        toValue: 1,
        duration: 500,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  const handleConnect = async () => {
    setLoading(true);
    setError(null);
    try {
      const status = await requestHealthPermissions();
      if (status === 'granted') {
        await saveSettings({ hasOnboarded: true });
        onComplete();
      } else {
        setError('Health access was denied. Enable it in Settings, Privacy and Security, Health.');
      }
    } catch {
      setError('Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      {/* Hero visual */}
      <View style={styles.heroArea}>
        <Animated.View
          style={[
            styles.heroBlob,
            {
              opacity: heroAnim,
              transform: [{
                scale: heroAnim.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }),
              }],
            },
          ]}
        />
        <View style={styles.cardCluster}>
          <FloatCard icon="footsteps-outline" rotate="-7deg" anim={heroAnim} delayOffset={0} />
          <FloatCard icon="moon-outline" rotate="4deg" anim={heroAnim} delayOffset={20} />
          <FloatCard icon="flame-outline" rotate="-3deg" anim={heroAnim} delayOffset={40} />
        </View>
        <Animated.View style={[styles.wordmarkPill, { opacity: heroAnim }]}>
          <Icon name="pulse" size={13} color={colors.text} />
          <Text style={styles.wordmark}>TEMPO</Text>
        </Animated.View>
      </View>

      {/* Text + CTA */}
      <View style={styles.bottom}>
        <Animated.View
          style={{
            opacity: textAnim,
            transform: [{
              translateY: textAnim.interpolate({ inputRange: [0, 1], outputRange: [20, 0] }),
            }],
          }}
        >
          <Text style={styles.headline}>
            Sleep sets the{'\n'}tempo of your life
          </Text>
        </Animated.View>

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <Animated.View
          style={{
            opacity: ctaAnim,
            transform: [{
              translateY: ctaAnim.interpolate({ inputRange: [0, 1], outputRange: [16, 0] }),
            }],
          }}
        >
          <TouchableOpacity
            style={styles.cta}
            onPress={handleConnect}
            disabled={loading}
            activeOpacity={0.85}
          >
            {loading ? (
              <ActivityIndicator color={colors.volt} />
            ) : (
              <>
                <Text style={styles.ctaText}>Connect Apple Health</Text>
                <Icon name="arrow-forward" size={18} color={colors.volt} />
              </>
            )}
          </TouchableOpacity>

          <View style={styles.privacyRow}>
            <Icon name="lock-closed" size={12} color={colors.faint} />
            <Text style={styles.privacyText}>
              Everything stays on your iPhone. Nothing is uploaded, ever.
            </Text>
          </View>
        </Animated.View>
      </View>
    </View>
  );
}

const CARD_W = Math.min(220, SCREEN_W * 0.56);

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  heroArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroBlob: {
    position: 'absolute',
    width: SCREEN_W * 0.95,
    height: SCREEN_W * 0.95,
    borderRadius: SCREEN_W,
    backgroundColor: colors.voltDim,
  },
  cardCluster: {
    gap: 14,
    alignItems: 'center',
  },
  floatCard: {
    width: CARD_W,
    backgroundColor: colors.card,
    borderRadius: radii.lg,
    padding: s.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
  },
  floatIconChip: {
    width: 40,
    height: 40,
    borderRadius: 13,
    backgroundColor: colors.volt,
    alignItems: 'center',
    justifyContent: 'center',
  },
  floatBars: {
    flex: 1,
    gap: 6,
  },
  floatBar: {
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.chip,
  },
  wordmarkPill: {
    position: 'absolute',
    top: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.volt,
    borderRadius: 50,
    paddingHorizontal: 13,
    paddingVertical: 7,
  },
  wordmark: {
    color: colors.text,
    fontSize: 11,
    fontWeight: '900',
    letterSpacing: 2,
  },
  bottom: {
    paddingHorizontal: s.lg,
    paddingBottom: 24,
  },
  headline: {
    color: colors.text,
    fontSize: 52,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: -2,
    lineHeight: 56,
    marginBottom: s.lg,
  },
  error: {
    color: colors.red,
    fontSize: 13,
    marginBottom: s.sm,
    lineHeight: 18,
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
  privacyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: s.md,
  },
  privacyText: {
    color: colors.faint,
    fontSize: 12,
  },
});
