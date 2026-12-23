import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { DailyDataPoint } from '../types/health';
import { LessonId } from '../utils/lessons';
import { Recovery } from '../utils/recovery';
import { SCORE_WEIGHTS, ScoreParts, scoreLabel } from '../utils/sleepScore';
import { formatClockMinutes } from '../utils/summaryCalculations';
import { formatHours } from '../utils/trends';
import { colors, radii, s } from '../utils/theme';
import { Icon } from './Icon';

interface Props {
  night: DailyDataPoint | undefined;
  recovery: Recovery | null;
  parts?: ScoreParts | null; // shown on the Sleep tab only
  onPress?: () => void;
  onOpenLesson?: (id: LessonId) => void;
}

function Part({ label, earned, max, missing, onPress }: { label: string; earned: number | null; max: number; missing: string; onPress?: () => void }) {
  const value = earned != null ? `${Math.round(earned)} / ${max}` : missing;
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.7}
      style={styles.part}
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${earned != null ? `${Math.round(earned)} of ${max}` : missing}. Why it matters.`}
    >
      <View style={styles.partTop}>
        <Text style={styles.partLabel}>{label}</Text>
        <Text style={styles.partValue}>{value}</Text>
        <Icon name="chevron-forward" size={14} color="rgba(255,255,255,0.5)" />
      </View>
      <View style={styles.track}>
        {earned != null && <View style={[styles.fill, { width: `${(Math.round(earned) / max) * 100}%` }]} />}
      </View>
    </TouchableOpacity>
  );
}

export function SleepScoreCard({ night, recovery, parts, onPress, onOpenLesson }: Props) {
  const score = night?.sleepScore;

  if (!night || score == null) {
    return (
      <View style={styles.card}>
        <Text style={styles.eyebrow}>Last night</Text>
        <Text style={styles.emptyTitle}>No sleep recorded yet</Text>
        <Text style={styles.message}>
          Wear your Apple Watch to bed, or give it a few minutes to sync this morning. Pull down to check again.
        </Text>
      </View>
    );
  }

  return (
    <TouchableOpacity style={styles.card} onPress={onPress} disabled={!onPress} accessible={!!onPress} activeOpacity={0.85}>
      <View style={styles.top}>
        <Text style={styles.eyebrow}>Sleep Score</Text>
        {onPress && <Icon name="chevron-forward" size={16} color="rgba(255,255,255,0.5)" />}
      </View>
      <View style={styles.scoreRow}>
        <Text style={styles.score}>{score}</Text>
        <View style={styles.scoreSide}>
          <Text style={styles.recovery}>{recovery?.label ?? scoreLabel(score)}</Text>
          <Text style={styles.message}>{recovery?.message}</Text>
        </View>
      </View>

      <View style={styles.facts}>
        <View style={styles.fact}>
          <Text style={styles.factValue}>{formatHours(night.sleepHours ?? 0)}</Text>
          <Text style={styles.factLabel}>Asleep</Text>
        </View>
        {night.bedtimeMinutes != null && (
          <View style={styles.fact}>
            <Text style={styles.factValue}>{formatClockMinutes(night.bedtimeMinutes)}</Text>
            <Text style={styles.factLabel}>Fell asleep</Text>
          </View>
        )}
        {night.wakeMinutes != null && (
          <View style={styles.fact}>
            <Text style={styles.factValue}>{formatClockMinutes(night.wakeMinutes)}</Text>
            <Text style={styles.factLabel}>Woke up</Text>
          </View>
        )}
      </View>

      {parts && (
        <View style={styles.parts}>
          <Part label="Duration" earned={parts.duration} max={SCORE_WEIGHTS.duration} missing="" onPress={() => onOpenLesson?.('duration')} />
          <Part label="Bedtime" earned={parts.bedtime} max={SCORE_WEIGHTS.bedtime} missing="Needs more nights" onPress={() => onOpenLesson?.('regularity')} />
          <Part label="Interruptions" earned={parts.interruptions} max={SCORE_WEIGHTS.interruptions} missing="Not recorded" onPress={() => onOpenLesson?.('interruptions')} />
        </View>
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.ink, borderRadius: radii.lg, padding: 20, marginHorizontal: s.md, marginBottom: 12 },
  top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  eyebrow: { color: 'rgba(255,255,255,0.65)', fontSize: 14, fontWeight: '600' },
  scoreRow: { flexDirection: 'row', alignItems: 'center', gap: s.md, marginTop: 2 },
  score: { color: colors.volt, fontSize: 72, fontWeight: '900', letterSpacing: -3, lineHeight: 80, fontVariant: ['tabular-nums'] },
  scoreSide: { flex: 1 },
  recovery: { color: colors.textOnDark, fontSize: 20, fontWeight: '800' },
  message: { color: 'rgba(255,255,255,0.7)', fontSize: 14, lineHeight: 20, marginTop: 2 },
  emptyTitle: { color: colors.textOnDark, fontSize: 22, fontWeight: '800', marginTop: s.sm, marginBottom: 4 },
  facts: { flexDirection: 'row', marginTop: 14, paddingTop: 14, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: 'rgba(255,255,255,0.2)' },
  fact: { flex: 1 },
  factValue: { color: colors.textOnDark, fontSize: 16, fontWeight: '800', fontVariant: ['tabular-nums'] },
  factLabel: { color: 'rgba(255,255,255,0.6)', fontSize: 12, marginTop: 2 },
  parts: { marginTop: 12 },
  part: { paddingVertical: 8 },
  partTop: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 },
  partLabel: { flex: 1, color: colors.textOnDark, fontSize: 14, fontWeight: '600' },
  partValue: { color: 'rgba(255,255,255,0.7)', fontSize: 14, fontVariant: ['tabular-nums'] },
  track: { height: 4, borderRadius: 2, backgroundColor: colors.inkSoft, overflow: 'hidden' },
  fill: { height: 4, borderRadius: 2, backgroundColor: colors.volt },
});
