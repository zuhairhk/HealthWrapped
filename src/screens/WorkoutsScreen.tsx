import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  SafeAreaView,
  ScrollView,
  SectionList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useHealthData } from '../hooks/useHealthData';
import { WorkoutSample } from '../types/health';
import { colors, radii, s } from '../utils/theme';
import { Icon } from '../components/Icon';

// ─── Helpers ──────────────────────────────────────────────────────────────────

const TYPE_ICONS: Record<string, string> = {
  Running: 'walk-outline',
  Walking: 'footsteps-outline',
  Cycling: 'bicycle-outline',
  'Strength Training': 'barbell-outline',
  'Functional Training': 'body-outline',
  HIIT: 'flash-outline',
  Swimming: 'water-outline',
  Yoga: 'flower-outline',
  Hiking: 'trail-sign-outline',
  Rowing: 'boat-outline',
  'Core Training': 'fitness-outline',
  Pilates: 'body-outline',
  Other: 'ellipse-outline',
};

function typeIcon(type: string): string {
  return TYPE_ICONS[type] ?? 'fitness-outline';
}

function formatHM(totalMinutes: number): string {
  const h = Math.floor(totalMinutes / 60);
  const m = Math.round(totalMinutes % 60);
  if (h === 0) return `${m} min`;
  return `${h}:${String(m).padStart(2, '0')}`;
}

function monthKey(dateStr: string): string {
  const d = new Date(dateStr);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function monthLabel(key: string): string {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

// Hevy + Strava can both write the same session. Drop a workout if another
// one starts within 3 minutes with similar duration — prefer the one with a
// specific type over 'Other'.
function dedupeWorkouts(workouts: WorkoutSample[]): WorkoutSample[] {
  const sorted = [...workouts].sort((a, b) =>
    new Date(b.startDate).getTime() - new Date(a.startDate).getTime()
  );
  const kept: WorkoutSample[] = [];
  for (const w of sorted) {
    const wStart = new Date(w.startDate).getTime();
    const dup = kept.find(k => {
      const kStart = new Date(k.startDate).getTime();
      return Math.abs(kStart - wStart) < 3 * 60 * 1000 &&
        Math.abs(k.duration - w.duration) <= 3;
    });
    if (!dup) {
      kept.push(w);
    } else if (dup.type === 'Other' && w.type !== 'Other') {
      kept[kept.indexOf(dup)] = w; // prefer the named version
    }
  }
  return kept;
}

interface MonthSection {
  title: string;
  count: number;
  totalMinutes: number;
  totalCalories: number;
  totalDistance: number;
  data: WorkoutSample[];
}

// ─── Screen ───────────────────────────────────────────────────────────────────

export function WorkoutsScreen() {
  const { workouts: rawWorkouts, loading } = useHealthData(new Date().getFullYear());
  const [filter, setFilter] = useState('All');
  const [selected, setSelected] = useState<WorkoutSample | null>(null);

  const workouts = useMemo(() => dedupeWorkouts(rawWorkouts), [rawWorkouts]);

  // Only show filter tabs for types that actually exist, ordered by frequency
  const filters = useMemo(() => {
    const counts = new Map<string, number>();
    workouts.forEach(w => counts.set(w.type, (counts.get(w.type) ?? 0) + 1));
    const types = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t);
    return ['All', ...types];
  }, [workouts]);

  const filtered = filter === 'All' ? workouts : workouts.filter(w => w.type === filter);

  const sections: MonthSection[] = useMemo(() => {
    const groups = new Map<string, WorkoutSample[]>();
    filtered.forEach(w => {
      const key = monthKey(w.startDate);
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(w);
    });
    return [...groups.entries()]
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([key, items]) => ({
        title: monthLabel(key),
        count: items.length,
        totalMinutes: items.reduce((sum, w) => sum + w.duration, 0),
        totalCalories: items.reduce((sum, w) => sum + (w.calories ?? 0), 0),
        totalDistance: items.reduce((sum, w) => sum + (w.distance ?? 0), 0),
        data: items,
      }));
  }, [filtered]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.text} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Workouts</Text>

      {/* Filter chips */}
      <View style={styles.filterBar}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filters}
        >
          {filters.map(f => {
            const active = filter === f;
            return (
              <TouchableOpacity
                key={f}
                onPress={() => setFilter(f)}
                style={[styles.chip, active && styles.chipActive]}
                activeOpacity={0.7}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>{f}</Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <SectionList
        sections={sections}
        keyExtractor={item => item.id}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        renderSectionHeader={({ section }) => (
          <View style={styles.monthHeader}>
            <Text style={styles.monthTitle}>{section.title}</Text>
            <View style={styles.summaryCard}>
              <View style={styles.summaryCol}>
                <Text style={styles.summaryValue}>{section.count}</Text>
                <Text style={styles.summaryLabel}>Workouts</Text>
              </View>
              <View style={styles.summaryDivider} />
              <View style={styles.summaryCol}>
                <Text style={styles.summaryValue}>{formatHM(section.totalMinutes)}</Text>
                <Text style={styles.summaryLabel}>Time</Text>
              </View>
              {section.totalCalories > 0 && (
                <>
                  <View style={styles.summaryDivider} />
                  <View style={styles.summaryCol}>
                    <Text style={styles.summaryValue}>{Math.round(section.totalCalories).toLocaleString()}</Text>
                    <Text style={styles.summaryLabel}>Cal</Text>
                  </View>
                </>
              )}
              {section.totalDistance > 0 && (
                <>
                  <View style={styles.summaryDivider} />
                  <View style={styles.summaryCol}>
                    <Text style={styles.summaryValue}>{section.totalDistance.toFixed(1)}</Text>
                    <Text style={styles.summaryLabel}>km</Text>
                  </View>
                </>
              )}
            </View>
          </View>
        )}
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.row}
            onPress={() => setSelected(item)}
            activeOpacity={0.7}
          >
            <View style={styles.rowIcon}>
              <Icon name={typeIcon(item.type)} size={18} color={colors.text} />
            </View>
            <View style={styles.rowBody}>
              <Text style={styles.rowType}>{item.type}</Text>
              <Text style={styles.rowStat}>
                {formatHM(item.duration)}
                {item.distance ? `  ·  ${item.distance.toFixed(2)} km` : ''}
                {item.calories ? `  ·  ${item.calories} cal` : ''}
              </Text>
            </View>
            <View style={styles.rowRight}>
              <Text style={styles.rowDate}>
                {new Date(item.startDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
              </Text>
            </View>
            <Icon name="chevron-forward" size={16} color={colors.faint} />
          </TouchableOpacity>
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Icon name="barbell-outline" size={36} color={colors.faint} />
            <Text style={styles.emptyText}>
              {filter === 'All' ? 'No workouts yet this year.' : `No ${filter.toLowerCase()} workouts found.`}
            </Text>
          </View>
        }
      />

      {/* Detail modal */}
      <Modal visible={!!selected} animationType="slide" presentationStyle="pageSheet">
        {selected && (
          <SafeAreaView style={styles.modal}>
            <View style={styles.modalHeader}>
              <TouchableOpacity onPress={() => setSelected(null)} hitSlop={8}>
                <Text style={styles.doneText}>Done</Text>
              </TouchableOpacity>
            </View>
            <ScrollView contentContainerStyle={styles.modalContent}>
              <View style={styles.modalIconWrap}>
                <Icon name={typeIcon(selected.type)} size={28} color={colors.text} />
              </View>
              <Text style={styles.modalType}>{selected.type}</Text>
              <Text style={styles.modalDate}>
                {new Date(selected.startDate).toLocaleDateString('en-US', {
                  weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
                })}
                {' · '}
                {new Date(selected.startDate).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}
              </Text>

              <View style={styles.detailGrid}>
                {[
                  { label: 'Duration', value: formatHM(selected.duration), show: true },
                  { label: 'Distance', value: selected.distance ? `${selected.distance.toFixed(2)} km` : null, show: !!selected.distance },
                  { label: 'Calories', value: selected.calories ? `${selected.calories} cal` : null, show: !!selected.calories },
                  { label: 'Avg Heart Rate', value: selected.averageHeartRate ? `${Math.round(selected.averageHeartRate)} bpm` : null, show: !!selected.averageHeartRate },
                  {
                    label: 'Avg Pace',
                    value: selected.distance && selected.duration
                      ? `${Math.floor(selected.duration / selected.distance)}'${String(Math.round(((selected.duration / selected.distance) % 1) * 60)).padStart(2, '0')}" /km`
                      : null,
                    show: !!(selected.distance && selected.duration && ['Running', 'Walking', 'Hiking'].includes(selected.type)),
                  },
                ].filter(d => d.show && d.value).map(d => (
                  <View key={d.label} style={styles.detailCard}>
                    <Text style={styles.detailValue}>{d.value}</Text>
                    <Text style={styles.detailLabel}>{d.label}</Text>
                  </View>
                ))}
              </View>
            </ScrollView>
          </SafeAreaView>
        )}
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  title: {
    color: colors.text,
    fontSize: 26,
    fontWeight: '900',
    letterSpacing: -0.5,
    paddingHorizontal: s.md,
    paddingTop: s.md,
    paddingBottom: s.sm,
  },
  filterBar: {
    flexGrow: 0,
    flexShrink: 0,
    marginBottom: s.xs,
  },
  filters: {
    paddingHorizontal: s.md,
    gap: s.sm,
    alignItems: 'center',
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 50,
    backgroundColor: colors.card,
  },
  chipActive: {
    backgroundColor: colors.volt,
  },
  chipText: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: '600',
  },
  chipTextActive: {
    color: colors.text,
    fontWeight: '800',
  },
  list: {
    paddingHorizontal: s.md,
    paddingBottom: s.xl * 2,
  },
  monthHeader: {
    marginTop: s.lg,
    marginBottom: s.sm,
  },
  monthTitle: {
    color: colors.text,
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.3,
    marginBottom: s.sm,
  },
  summaryCard: {
    flexDirection: 'row',
    backgroundColor: colors.card,
    borderRadius: radii.md,
    paddingVertical: 12,
    paddingHorizontal: s.md,
    alignItems: 'center',
  },
  summaryCol: { flex: 1 },
  summaryValue: {
    color: colors.text,
    fontSize: 16,
    fontWeight: '800',
  },
  summaryLabel: {
    color: colors.faint,
    fontSize: 11,
    marginTop: 1,
  },
  summaryDivider: {
    width: 1,
    height: 26,
    backgroundColor: colors.border,
    marginRight: s.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.card,
    borderRadius: radii.md,
    padding: s.md,
    marginBottom: s.sm,
    gap: 12,
  },
  rowIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.voltDim,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowBody: { flex: 1 },
  rowType: {
    color: colors.text,
    fontSize: 15,
    fontWeight: '700',
  },
  rowStat: {
    color: colors.muted,
    fontSize: 13,
    marginTop: 2,
  },
  rowRight: {
    alignItems: 'flex-end',
    maxWidth: 110,
  },
  rowDate: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: '600',
  },
  rowSource: {
    color: colors.faint,
    fontSize: 11,
    marginTop: 2,
  },
  empty: {
    alignItems: 'center',
    paddingTop: 80,
    gap: s.md,
  },
  emptyText: {
    color: colors.muted,
    fontSize: 14,
  },
  // Modal
  modal: { flex: 1, backgroundColor: colors.bg },
  modalHeader: { padding: s.md, alignItems: 'flex-end' },
  doneText: { color: colors.text, fontSize: 16, fontWeight: '700' },
  modalContent: { paddingHorizontal: s.lg, alignItems: 'center', paddingBottom: s.xl },
  modalIconWrap: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.volt,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: s.md,
    marginBottom: s.md,
  },
  modalType: {
    color: colors.text,
    fontSize: 26,
    fontWeight: '900',
    letterSpacing: -0.5,
  },
  modalDate: {
    color: colors.muted,
    fontSize: 14,
    marginTop: 4,
    marginBottom: s.lg,
    textAlign: 'center',
  },
  detailGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: s.sm,
    width: '100%',
  },
  detailCard: {
    width: '48.5%',
    backgroundColor: colors.card,
    borderRadius: radii.md,
    padding: s.md,
  },
  detailValue: {
    color: colors.text,
    fontSize: 18,
    fontWeight: '800',
  },
  detailLabel: {
    color: colors.faint,
    fontSize: 12,
    marginTop: 2,
  },
});
