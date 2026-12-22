import React, { ReactNode, Ref } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { s } from '../utils/theme';
import { Icon } from './Icon';

export const SHARE_CARD_WIDTH = 360;
export const SHARE_CARD_HEIGHT = 640;

interface Props {
  ref: Ref<View>;
  icon: string;
  bg: string;
  text: string;
  ghost: string;
  children: ReactNode;
}

// Rendered off screen at a fixed 9:16 size, so the image is the same on every
// iPhone. Holds no controls, only what should appear in the shared image.
export function WrappedShareCard({ ref, icon, bg, text, ghost, children }: Props) {
  return (
    <View style={styles.offscreen} pointerEvents="none" accessibilityElementsHidden>
      <View ref={ref} collapsable={false} style={[styles.card, { backgroundColor: bg }]}>
        <View style={styles.ghostWrap}>
          <Icon name={icon} size={SHARE_CARD_WIDTH * 1.1} color={ghost} />
        </View>
        <View style={styles.content}>{children}</View>
        <View style={styles.brand}>
          <Icon name="pulse" size={14} color={text} />
          <Text style={[styles.brandText, { color: text }]}>TEMPO</Text>
        </View>
      </View>
    </View>
  );
}

interface StatProps {
  eyebrow: string;
  value: string;
  detail?: string;
  icon: string;
  text: string;
  sub: string;
  chip: string;
  chipIcon: string;
}

export function WrappedShareStat({ eyebrow, value, detail, icon, text, sub, chip, chipIcon }: StatProps) {
  return (
    <>
      <View style={[styles.iconChip, { backgroundColor: chip }]}>
        <Icon name={icon} size={24} color={chipIcon} />
      </View>
      <Text style={[styles.eyebrow, { color: sub }]}>{eyebrow}</Text>
      <Text style={[styles.value, { color: text }]} numberOfLines={2} adjustsFontSizeToFit>{value}</Text>
      {detail ? <Text style={[styles.detail, { color: sub }]}>{detail}</Text> : null}
    </>
  );
}

const styles = StyleSheet.create({
  offscreen: {
    position: 'absolute',
    left: -SHARE_CARD_WIDTH * 2,
    top: 0,
  },
  card: {
    width: SHARE_CARD_WIDTH,
    height: SHARE_CARD_HEIGHT,
    overflow: 'hidden',
    padding: s.lg,
  },
  ghostWrap: {
    ...(StyleSheet.absoluteFill as object),
    alignItems: 'flex-end',
    justifyContent: 'flex-end',
    right: -SHARE_CARD_WIDTH * 0.3,
    bottom: -SHARE_CARD_WIDTH * 0.2,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
  },
  iconChip: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: s.lg,
  },
  eyebrow: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 2.5,
    marginBottom: s.sm,
  },
  value: {
    fontSize: 64,
    fontWeight: '900',
    fontStyle: 'italic',
    letterSpacing: -3,
    lineHeight: 70,
  },
  detail: {
    fontSize: 16,
    fontWeight: '500',
    lineHeight: 23,
    marginTop: s.md,
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  brandText: {
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 2,
  },
});
