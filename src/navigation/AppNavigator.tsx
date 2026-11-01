import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, StatusBar, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { OnboardingScreen } from '../screens/OnboardingScreen';
import { HomeScreen } from '../screens/HomeScreen';
import { TrendsScreen } from '../screens/TrendsScreen';
import { WorkoutsScreen } from '../screens/WorkoutsScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import { WrappedScreen } from '../screens/WrappedScreen';
import { NoHealthDataScreen } from '../screens/NoHealthDataScreen';
import { useHealthDataCheck } from '../hooks/useHealthDataCheck';
import { getSettings, saveSettings } from '../utils/storage';
import { colors } from '../utils/theme';
import { Icon } from '../components/Icon';

type Tab = 'home' | 'trends' | 'workouts' | 'settings';

const TABS: { key: Tab; label: string; icon: string; iconActive: string }[] = [
  { key: 'home',     label: 'Home',     icon: 'home-outline',        iconActive: 'home' },
  { key: 'trends',   label: 'Trends',   icon: 'stats-chart-outline', iconActive: 'stats-chart' },
  { key: 'workouts', label: 'Workouts', icon: 'barbell-outline',     iconActive: 'barbell' },
  { key: 'settings', label: 'Settings', icon: 'settings-outline',    iconActive: 'settings' },
];

function TabBar({ tab, setTab }: { tab: Tab; setTab: (t: Tab) => void }) {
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
    </View>
  );
}

function MainApp({ onResetOnboarding }: { onResetOnboarding: () => void }) {
  const [tab, setTab] = useState<Tab>('home');
  const [showWrapped, setShowWrapped] = useState(false);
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

  const renderScreen = () => {
    switch (tab) {
      case 'home':     return <HomeScreen onOpenWrapped={() => setShowWrapped(true)} />;
      case 'trends':   return <TrendsScreen />;
      case 'workouts': return <WorkoutsScreen />;
      case 'settings': return <SettingsScreen onResetOnboarding={onResetOnboarding} />;
    }
  };

  return (
    <View style={styles.container}>
      <SafeAreaView style={styles.topSafe} edges={['top']} />
      <View style={styles.screen}>{renderScreen()}</View>
      <TabBar tab={tab} setTab={setTab} />
      <Modal visible={showWrapped} animationType="slide" statusBarTranslucent>
        <WrappedScreen onClose={() => setShowWrapped(false)} />
      </Modal>
    </View>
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
