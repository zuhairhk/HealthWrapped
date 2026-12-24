import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Line, Path } from 'react-native-svg';
import { SleepNight, SleepStage } from '../utils/sleep';
import { formatHours } from '../utils/trends';
import { colors } from '../utils/theme';

const ROWS: { stage: SleepStage; label: string }[] = [
  { stage: 'awake', label: 'Awake' },
  { stage: 'rem', label: 'REM' },
  { stage: 'core', label: 'Core' },
  { stage: 'deep', label: 'Deep' },
];
const LABEL_W = 52;
const TOTAL_W = 62;

const time = (iso: string) => new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });

export const hasStages = (night: SleepNight | undefined): night is SleepNight =>
  !!night && night.segments.some(x => x.stage !== 'asleep');

export function StageChart({ night, rowHeight = 30 }: { night: SleepNight; rowHeight?: number }) {
  const [width, setWidth] = useState(0);
  const segments = night.segments.filter(x => x.stage !== 'asleep');

  const start = new Date(night.segments[0].start).getTime();
  const end = new Date(night.wokeAt).getTime();
  const rowStyle = { height: rowHeight, lineHeight: rowHeight };
  const plotW = Math.max(0, width - LABEL_W - TOTAL_W);
  const x = (iso: string) => ((new Date(iso).getTime() - start) / (end - start)) * plotW;
  const y = (stage: SleepStage) => ROWS.findIndex(r => r.stage === stage) * rowHeight + rowHeight / 2;
  const path = segments
    .map((seg, i) => `${i === 0 ? 'M' : 'L'}${x(seg.start).toFixed(1)},${y(seg.stage)} L${x(seg.end).toFixed(1)},${y(seg.stage)}`)
    .join(' ');
  const hoursIn = (stage: SleepStage) =>
    segments.filter(seg => seg.stage === stage)
      .reduce((sum, seg) => sum + (new Date(seg.end).getTime() - new Date(seg.start).getTime()) / 3600000, 0);

  return (
    <View
      style={styles.wrap}
      onLayout={e => setWidth(e.nativeEvent.layout.width)}
      accessible
      accessibilityLabel={ROWS.map(r => `${r.label} ${formatHours(hoursIn(r.stage))}`).join(', ')}
    >
      <View style={styles.row}>
        <View style={{ width: LABEL_W }}>
          {ROWS.map(r => <Text key={r.stage} style={[styles.label, rowStyle]}>{r.label}</Text>)}
        </View>
        {plotW > 0 && (
          <Svg width={plotW} height={rowHeight * ROWS.length}>
            {ROWS.map(r => (
              <Line key={r.stage} x1={0} x2={plotW} y1={y(r.stage)} y2={y(r.stage)} stroke={colors.border} strokeWidth={1} />
            ))}
            <Path d={path} stroke={colors.text} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" fill="none" />
          </Svg>
        )}
        <View style={{ width: TOTAL_W }}>
          {ROWS.map(r => <Text key={r.stage} style={[styles.label, rowStyle, styles.total]}>{formatHours(hoursIn(r.stage))}</Text>)}
        </View>
      </View>
      <View style={styles.times}>
        <Text style={styles.time}>{time(night.segments[0].start)}</Text>
        <Text style={styles.time}>{time(night.wokeAt)}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginTop: 8 },
  row: { flexDirection: 'row' },
  label: { color: colors.muted, fontSize: 13 },
  total: { textAlign: 'right', color: colors.text, fontWeight: '600', fontVariant: ['tabular-nums'] },
  times: { flexDirection: 'row', justifyContent: 'space-between', marginLeft: LABEL_W, marginRight: TOTAL_W, marginTop: 2 },
  time: { color: colors.muted, fontSize: 11 },
});
