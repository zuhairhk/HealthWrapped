import React, { useId, useMemo, useState } from 'react';
import { GestureResponderEvent, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';
import { colors } from '../utils/theme';
import { smoothPath, splitRuns, XY } from '../utils/linePath';

interface Props {
  values: (number | null)[];
  height: number;
  average?: number | null;
  color?: string;
  // Space on the right for scale labels; leave out for a bare line
  formatScale?: (v: number) => string;
  xLabels?: string[]; // spread evenly under the chart
  selected?: number | null;
  onSelect?: (index: number) => void;
  accessibilityLabel: string;
}

const PAD_Y = 10;
const PAD_X = 6;
const SCALE_W = 58;

export function LineChart({
  values, height, average, color = colors.text, formatScale, xLabels, selected, onSelect, accessibilityLabel,
}: Props) {
  const [width, setWidth] = useState(0);
  const fillId = useId().replace(/[^a-zA-Z0-9]/g, '');
  const plotW = Math.max(0, width - (formatScale ? SCALE_W : 0));

  const { xy, min, max, yFor } = useMemo(() => {
    const present = values.filter((v): v is number => v != null);
    if (average != null) present.push(average);
    const lo = present.length > 0 ? Math.min(...present) : 0;
    const hi = present.length > 0 ? Math.max(...present) : 1;
    // A flat line has no range of its own, so it runs through the middle
    const y = (v: number) => PAD_Y + (hi > lo ? 1 - (v - lo) / (hi - lo) : 0.5) * (height - PAD_Y * 2);
    const step = values.length > 1 ? (plotW - PAD_X * 2) / (values.length - 1) : 0;
    return {
      xy: values.map((v, i): XY | null => (v == null ? null : { x: PAD_X + i * step, y: y(v) })),
      min: lo, max: hi, yFor: y,
    };
  }, [values, average, height, plotW]);

  const runs = useMemo(() => splitRuns(xy), [xy]);
  const lastIndex = xy.reduce((last, p, i) => (p ? i : last), -1);
  const marker = selected != null ? xy[selected] : xy[lastIndex];

  const select = (e: GestureResponderEvent) => {
    if (!onSelect || values.length === 0) return;
    const ratio = (e.nativeEvent.locationX - PAD_X) / Math.max(1, plotW - PAD_X * 2);
    onSelect(Math.min(values.length - 1, Math.max(0, Math.round(ratio * (values.length - 1)))));
  };

  return (
    <View accessible accessibilityRole="image" accessibilityLabel={accessibilityLabel}>
      <View
        style={{ height }}
        onLayout={e => setWidth(e.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => !!onSelect}
        onMoveShouldSetResponder={() => !!onSelect}
        onResponderGrant={select}
        onResponderMove={select}
      >
        {width > 0 && (
          <View pointerEvents="none">
            <Svg width={plotW} height={height}>
              <Defs>
                <LinearGradient id={fillId} x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={color} stopOpacity={0.12} />
                  <Stop offset="1" stopColor={color} stopOpacity={0} />
                </LinearGradient>
              </Defs>
              {average != null && lastIndex >= 0 && (
                <Line
                  x1={0} x2={plotW} y1={yFor(average)} y2={yFor(average)}
                  stroke={colors.faint} strokeWidth={1} strokeDasharray="3 5"
                />
              )}
              {runs.map((run, i) => {
                const line = smoothPath(run);
                return (
                  <React.Fragment key={i}>
                    {run.length > 1 && (
                      <Path d={`${line} L${run[run.length - 1].x},${height} L${run[0].x},${height} Z`} fill={`url(#${fillId})`} />
                    )}
                    {run.length > 1
                      ? <Path d={line} stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
                      : <Circle cx={run[0].x} cy={run[0].y} r={2} fill={color} />}
                  </React.Fragment>
                );
              })}
              {selected != null && marker && (
                <Line x1={marker.x} x2={marker.x} y1={0} y2={height} stroke={colors.border} strokeWidth={1.5} />
              )}
              {marker && <Circle cx={marker.x} cy={marker.y} r={5} fill={color === colors.text ? colors.volt : colors.card} stroke={color} strokeWidth={2} />}
            </Svg>
            {formatScale && lastIndex >= 0 && (
              <View style={styles.scale}>
                <Text style={styles.scaleText}>{formatScale(max)}</Text>
                {min !== max && <Text style={styles.scaleText}>{formatScale(min)}</Text>}
              </View>
            )}
          </View>
        )}
      </View>
      {xLabels && (
        <View style={[styles.xLabels, formatScale && { marginRight: SCALE_W }]}>
          {xLabels.map((label, i) => <Text key={i} style={styles.xText}>{label}</Text>)}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  scale: { position: 'absolute', right: 0, top: 2, bottom: 2, width: SCALE_W - 8, justifyContent: 'space-between', alignItems: 'flex-end' },
  scaleText: { color: colors.muted, fontSize: 11, fontVariant: ['tabular-nums'] },
  xLabels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  xText: { color: colors.muted, fontSize: 11 },
});
