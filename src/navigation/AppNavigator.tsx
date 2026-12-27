import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Modal, StatusBar, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { OnboardingScreen } from '../screens/OnboardingScreen';
import { HomeScreen } from '../screens/HomeScreen';
import { TrendsScreen } from '../screens/TrendsScreen';
import { SleepScreen } from '../screens/SleepScreen';
import { HabitsScreen } from '../screens/HabitsScreen';
import { TrendDetailScreen } from '../screens/TrendDetailScreen';
import { StageDetailScreen } from '../screens/StageDetailScreen';
import { WorkoutsScreen } from '../screens/WorkoutsScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import { LearnScreen } from '../screens/LearnScreen';
import { WrappedScreen } from '../screens/WrappedScreen';
import { NoHealthDataScreen } from '../screens/NoHealthDataScreen';
import { DailyHistoryProvider } from '../hooks/DailyHistoryProvider';
import { DailyLogProvider } from '../hooks/DailyLogProvider';
import { useHealthDataCheck } from '../hooks/useHealthDataCheck';
import { useReminders } from '../hooks/useReminders';
import { getSettings, saveSettings } from '../utils/storage';
import { LessonId } from '../utils/lessons';
import { SleepNight } from '../utils/sleep';
import { colors, s } from '../utils/theme';
import { TrendMetric, TrendRange } from '../utils/trends';
import { Icon } from '../components/Icon';
import { SheetPage } from '../components/SheetPage';

type Tab = 'home' | 'trends' | 'sleep' | 'habits';
type Sheet = 'settings' | 'workouts' | 'wrapped' | 'learn' | null;

const TABS: { key: Tab; label: string; icon: string; iconActive: string }[] = [
  { key: 'home',   label: 'Home',   icon: 'home-outline',        iconActive: 'home' },
  { key: 'trends', label: 'Trends', icon: 'trending-up-outline', iconActive: 'trending-up' },
  { key: 'sleep',  label: 'Sleep',  icon: 'moon-outline',        iconActive: 'moon' },
  { key: 'habits', label: 'Habits', icon: 'checkmark-circle-outline', iconActive: 'checkmark-circle' },
];

function TabBar({ tab, setTab, onOpenWrapped }: { tab: Tab; setTab: (t: Tab) => void; onOpenWrapped: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.tabBar, { paddingBottom: insets.bottom || 16 }]}>
      {TABS.map(t => {
        const active = tab === t.key;
        return (
          <TouchableOpacity
            key={t.key}
            style={styles.tab}
            onPress={() => setTab(t.key)}
            activeOpacity={0.7}
            accessibilityRole="tab"
            accessibilityLabel={t.label}
            accessibilityState={{ selected: active }}
          >
            <Icon
              name={active ? t.iconActive : t.icon}
              size={22}
              color={active ? colors.accent : colors.muted}
            />
            <Text style={[styles.tabLabel, active && styles.tabLabelActive]}>
              {t.label}
            </Text>
          </TouchableOpacity>
        );
      })}
      {/* Opens the full-screen story over the current tab, so it is never the selected one */}
      <TouchableOpacity
        style={styles.tab}
        onPress={onOpenWrapped}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel="Wrapped"
      >
        <Icon name="sparkles-outline" size={22} color={colors.muted} />
        <Text style={styles.tabLabel}>Wrapped</Text>
      </TouchableOpacity>
    </View>
  );
}

function Tabs({ onResetOnboarding }: { onResetOnboarding: () => void }) {
  const [tab, setTab] = useState<Tab>('home');
  const [sheet, setSheet] = useState<Sheet>(null);
  const [settingsVersion, setSettingsVersion] = useState(0);
  const [trend, setTrend] = useState<{ metric: TrendMetric; range: TrendRange } | null>(null);
  const [stages, setStages] = useState<SleepNight | null>(null);
  const [lesson, setLesson] = useState<LessonId | null>(null);

  // Every reminder is about sleep
  const openFromReminder = useCallback(() => {
    setSheet(null);
    setTrend(null);
    setStages(null);
    setTab('sleep');
  }, []);
  useReminders(openFromReminder);

  const close = () => {
    if (sheet === 'settings') setSettingsVersion(v => v + 1);
    setSheet(null);
  };
  const openSettings = () => setSheet('settings');
  const openWrapped = () => setSheet('wrapped');
  const openLesson = (id: LessonId | null) => { setLesson(id); setSheet('learn'); };
  const openTrend = (metric: TrendMetric, range: TrendRange) => setTrend({ metric, range });

  const renderScreen = () => {
    switch (tab) {
      case 'home':
        return <HomeScreen onOpenSettings={openSettings} settingsVersion={settingsVersion} />;
      case 'trends':
        return (
          <TrendsScreen
            onOpenSettings={openSettings}
            onOpenWorkouts={() => setSheet('workouts')}
            onOpenTrend={openTrend}
          />
        );
      case 'sleep':
        return <SleepScreen onOpenSettings={openSettings} onOpenTrend={openTrend} onOpenStages={setStages} onOpenLesson={openLesson} />;
      case 'habits':
        return <HabitsScreen onOpenSettings={openSettings} />;
    }
  };

  return (
    <View style={styles.container}>
      <SafeAreaView style={styles.topSafe} edges={['top']} />
      <View style={styles.screen}>{renderScreen()}</View>
      <TabBar tab={tab} setTab={setTab} onOpenWrapped={openWrapped} />

      <Modal visible={sheet === 'wrapped'} animationType="slide" onRequestClose={close}>
        <WrappedScreen onClose={close} />
      </Modal>
      <Modal visible={sheet === 'workouts'} animationType="slide" onRequestClose={close}>
        <SheetPage onClose={close}><WorkoutsScreen /></SheetPage>
      </Modal>
      <Modal visible={sheet === 'settings'} animationType="slide" onRequestClose={close}>
        <SheetPage onClose={close}><SettingsScreen onResetOnboarding={onResetOnboarding} /></SheetPage>
      </Modal>

      <Modal visible={sheet === 'learn'} animationType="slide" onRequestClose={close}>
        <LearnScreen initial={lesson} onClose={close} />
      </Modal>

      {trend && <TrendDetailScreen metric={trend.metric} initialRange={trend.range} onClose={() => setTrend(null)} />}
      {stages && <StageDetailScreen night={stages} onClose={() => setStages(null)} />}
    </View>
  );
}

function MainApp({ onResetOnboarding }: { onResetOnboarding: () => void }) {
  const { status, rechecking, check, continueAnyway } = useHealthDataCheck();

  if (status === 'checking') {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={colors.accent} size="large" />
      </View>
    );
  }

  if (status === 'none') {
    return (
      <SafeAreaView style={styles.container}>
        <NoHealthDataScreen
          checking={rechecking}
          onCheckAgain={check}
          onContinue={continueAnyway}
        />
      </SafeAreaView>
    );
  }

  return (
    <DailyHistoryProvider>
      <DailyLogProvider>
        <Tabs onResetOnboarding={onResetOnboarding} />
      </DailyLogProvider>
    </DailyHistoryProvider>
  );
}

export function AppNavigator() {
  const [hasOnboarded, setHasOnboarded] = useState<boolean | null>(null);

  useEffect(() => {
    getSettings().then(s => setHasOnboarded(s.hasOnboarded));
  }, []);

  if (hasOnboarded === null) return null;

  return (
    <SafeAreaProvider>
      <StatusBar barStyle="dark-content" backgroundColor={colors.bg} />
      {!hasOnboarded ? (
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
          <OnboardingScreen onComplete={() => setHasOnboarded(true)} />
        </SafeAreaView>
      ) : (
        <MainApp onResetOnboarding={async () => {
          await saveSettings({ hasOnboarded: false });
          setHasOnboarded(false);
        }} />
      )}
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container:  { flex: 1, backgroundColor: colors.bg },
  center:     { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' },
  topSafe:    { backgroundColor: colors.bg },
  screen:     { flex: 1 },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: colors.card,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
    paddingTop: 10,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
  },
  tabLabel:       { color: colors.muted, fontSize: 10, fontWeight: '500' },
  tabLabelActive: { color: colors.accent, fontWeight: '700' },
});
