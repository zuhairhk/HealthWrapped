import React, { useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { useDailyHistory } from '../hooks/DailyHistoryProvider';
import { fetchHourlySteps } from '../services/healthKitService';
import { smoothPath } from '../utils/linePath';
import { addDays, dayLabel, parseLocalDate } from '../utils/localDate';
import { buildDaySteps, DaySteps } from '../utils/daySteps';
import { colors, s } from '../utils/theme';
import { Card } from './Card';
import { DateNav } from './DateNav';

const HEIGHT = 110;
const PAD = 7;
const AVERAGE_DAYS = 30;
const whole = (v: number) => Math.round(v).toLocaleString('en-US');

export function DayStepsCard() {
  const { points, today } = useDailyHistory();
  const [picked, setPicked] = useState<string | null>(null);
  const day = picked ?? today;
  const isToday = day === today;
  const [steps, setSteps] = useState<DaySteps | null>(null);
  const [width, setWidth] = useState(0);

  // `points` changes on every sync, so this keeps pace with the rest of Home
  useEffect(() => {
    let live = true;
    // An earlier day is read as it stood at its last moment
    const until = isToday ? new Date() : new Date(parseLocalDate(addDays(day, 1)).getTime() - 1);
    fetchHourlySteps(parseLocalDate(addDays(day, -AVERAGE_DAYS)), until)
      .then(hours => { if (live) setSteps(buildDaySteps(hours, until)); });
    return () => { live = false; };
  }, [points, day, isToday]);

  const lines = useMemo(() => {
    if (!steps || width === 0) return null;
    const max = Math.max(1, ...steps.day, ...steps.average);
    const at = (v: number, hour: number) => ({
      x: PAD + (hour / 24) * (width - PAD * 2),
      y: PAD + (1 - v / max) * (HEIGHT - PAD * 2),
    });
    // Each total is for the end of its hour, except the last one, which is for now
    const line = (values: number[], end = 24) => [at(0, 0), ...values.map((v, h) => at(v, Math.min(h + 1, end)))];
    return {
      day: line(steps.day, steps.hourNow),
      average: steps.average.length > 0 ? line(steps.average) : [],
      usual: steps.usualNow != null ? at(steps.usualNow, steps.hourNow) : null,
    };
  }, [steps, width]);

  if (!steps) return null;
  const count = steps.day[steps.day.length - 1];
  const usual = steps.usualNow;
  const tip = lines?.day[lines.day.length - 1];
  const usualTip = lines?.usual;

  return (
    <Card
      title="Steps"
      controls={
        <DateNav
          label={dayLabel(day, today)}
          unit="day"
          onBack={() => setPicked(addDays(day, -1))}
          onForward={isToday ? undefined : () => { const next = addDays(day, 1); setPicked(next === today ? null : next); }}
        />
      }
    >
      <View style={styles.numbers}>
        <View style={styles.number}>
          <Text style={styles.value}>{whole(count)}</Text>
          <Text style={styles.label}>{isToday ? 'So far' : 'Total'}</Text>
        </View>
        {usual != null && (
          <View style={styles.number}>
            <Text style={[styles.value, styles.usual]}>{whole(usual)}</Text>
            <Text style={styles.label}>{isToday ? 'Usual by now' : 'Usual day'}</Text>
          </View>
        )}
      </View>
      <View style={{ height: HEIGHT }} onLayout={e => setWidth(e.nativeEvent.layout.width)}>
        {lines && tip && (
          <Svg width={width} height={HEIGHT}>
            <Line x1={tip.x} x2={tip.x} y1={0} y2={HEIGHT} stroke={colors.border} strokeWidth={1.5} />
            <Path d={smoothPath(lines.average)} stroke="#C9C9C2" strokeWidth={2} fill="none" strokeLinecap="round" />
            <Path d={smoothPath(lines.day)} stroke={colors.text} strokeWidth={2.5} fill="none" strokeLinecap="round" />
            {usualTip && <Circle cx={usualTip.x} cy={usualTip.y} r={4} fill="#A9A9A2" />}
            <Circle cx={tip.x} cy={tip.y} r={5} fill={colors.volt} stroke={colors.text} strokeWidth={2} />
          </Svg>
        )}
      </View>
      <View style={styles.axis}>
        <Text style={styles.axisText}>12 AM</Text>
        <Text style={styles.axisText}>12 PM</Text>
        <Text style={styles.axisText}>12 AM</Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  numbers: { flexDirection: 'row', gap: s.lg, marginTop: 8, marginBottom: 8 },
  number: {},
  value: { color: colors.text, fontSize: 26, fontWeight: '900', letterSpacing: -0.5, fontVariant: ['tabular-nums'] },
  usual: { color: colors.muted },
  label: { color: colors.muted, fontSize: 13 },
  axis: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 },
  axisText: { color: colors.muted, fontSize: 11 },
});
