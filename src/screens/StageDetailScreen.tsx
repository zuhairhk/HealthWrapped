import React from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { LandscapePage } from '../components/LandscapePage';
import { StageChart } from '../components/StageChart';
import { SleepNight } from '../utils/sleep';
import { colors } from '../utils/theme';
import { formatHours } from '../utils/trends';

export function StageDetailScreen({ night, onClose }: { night: SleepNight; onClose: () => void }) {
  const { height } = useWindowDimensions();
  return (
    <LandscapePage
      onClose={onClose}
      header={(
        <View style={styles.head}>
          <Text style={styles.title}>Sleep stages</Text>
          <Text style={styles.value}>{formatHours(night.hours)}</Text>
        </View>
      )}
    >
      <StageChart night={night} rowHeight={Math.max(30, Math.floor((height - 150) / 4))} />
    </LandscapePage>
  );
}

const styles = StyleSheet.create({
  head: { flex: 1 },
  title: { color: colors.muted, fontSize: 13, fontWeight: '700' },
  value: { color: colors.text, fontSize: 28, fontWeight: '900', letterSpacing: -0.5, fontVariant: ['tabular-nums'] },
});
