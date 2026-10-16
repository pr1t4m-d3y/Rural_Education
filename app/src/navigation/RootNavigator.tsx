import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, StatusBar } from 'react-native';
import { useAppStore } from '../state/useAppStore';
import { initDatabases } from '../db/database';
import { syncEngine } from '../sync/syncEngine';

import { OnboardingScreen } from '../screens/OnboardingScreen';
import { DiscoverScreen } from '../screens/DiscoverScreen';
import { TryItScreen } from '../screens/TryItScreen';
import { LearnScreen } from '../screens/LearnScreen';
import { ReviseScreen } from '../screens/ReviseScreen';
import { OpportunitiesScreen } from '../screens/OpportunitiesScreen';
import { CommunityScreen } from '../screens/CommunityScreen';
import { DoorCardScreen } from '../screens/DoorCardScreen';
import { TeacherClassroomScreen } from '../screens/TeacherClassroomScreen';

export type ScreenTab =
  | 'onboarding'
  | 'discover'
  | 'tryit'
  | 'learn'
  | 'revise'
  | 'opportunities'
  | 'community'
  | 'doorcard'
  | 'teacher';

export const RootNavigator: React.FC = () => {
  const { currentProfile, isOnline, setIsOnline } = useAppStore();
  const [currentTab, setCurrentTab] = useState<ScreenTab>('onboarding');
  const [dbReady, setDbReady] = useState(false);

  useEffect(() => {
    setupApp();
  }, []);

  const setupApp = async () => {
    try {
      await initDatabases();
      setDbReady(true);
      const online = await syncEngine.isOnline();
      setIsOnline(online);
      syncEngine.startPeriodicSync();
    } catch {
      setDbReady(true);
    }
  };

  const navItems: { tab: ScreenTab; label: string; icon: string }[] = [
    { tab: 'discover', label: 'Discover', icon: '🧭' },
    { tab: 'tryit', label: 'Try-It', icon: '🛠️' },
    { tab: 'learn', label: 'Learn', icon: '💡' },
    { tab: 'revise', label: 'Revise', icon: '🔄' },
    { tab: 'opportunities', label: 'Opps', icon: '🎓' },
    { tab: 'community', label: 'Classes', icon: '👥' },
    { tab: 'doorcard', label: 'DoorCard', icon: '🪪' },
    { tab: 'teacher', label: 'Teacher', icon: '👨‍🏫' },
  ];

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#0B0F19" />

      {/* Top Status Bar Indicator (Offline vs Online) */}
      <View style={styles.topStatus}>
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={[styles.dot, isOnline ? styles.dotOnline : styles.dotOffline]} />
          <Text style={styles.statusText}>{isOnline ? 'ONLINE' : 'OFFLINE MODE (Zero Data)'}</Text>
        </View>
        <TouchableOpacity
          onPress={() => setCurrentTab('onboarding')}
          style={styles.profileBadge}
        >
          <Text style={styles.profileBadgeText}>
            {currentProfile ? `${currentProfile.avatar === 'lion' ? '🦁' : '🐘'} ${currentProfile.name}` : '👤 Profiles'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Screen Body */}
      <View style={styles.body}>
        {currentTab === 'onboarding' && (
          <OnboardingScreen onComplete={() => setCurrentTab('discover')} />
        )}
        {currentTab === 'discover' && (
          <DiscoverScreen onSelectCareer={(cId) => setCurrentTab('learn')} />
        )}
        {currentTab === 'tryit' && <TryItScreen />}
        {currentTab === 'learn' && <LearnScreen />}
        {currentTab === 'revise' && <ReviseScreen />}
        {currentTab === 'opportunities' && <OpportunitiesScreen />}
        {currentTab === 'community' && <CommunityScreen />}
        {currentTab === 'doorcard' && <DoorCardScreen />}
        {currentTab === 'teacher' && <TeacherClassroomScreen />}
      </View>

      {/* Bottom Navigation Bar */}
      <View style={styles.navBar}>
        {navItems.map((item) => {
          const isActive = currentTab === item.tab;
          return (
            <TouchableOpacity
              key={item.tab}
              style={[styles.navButton, isActive && styles.navButtonActive]}
              onPress={() => setCurrentTab(item.tab)}
            >
              <Text style={styles.navIcon}>{item.icon}</Text>
              <Text style={[styles.navLabel, isActive && styles.navLabelActive]} numberOfLines={1}>
                {item.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0B0F19' },
  topStatus: {
    height: 40,
    backgroundColor: '#0F172A',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
  },
  dot: { width: 8, height: 8, borderRadius: 4, marginRight: 6 },
  dotOnline: { backgroundColor: '#10B981' },
  dotOffline: { backgroundColor: '#F59E0B' },
  statusText: { color: '#94A3B8', fontSize: 11, fontWeight: '700' },
  profileBadge: {
    backgroundColor: '#1E293B',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  profileBadgeText: { color: '#F1F5F9', fontSize: 11, fontWeight: '600' },
  body: { flex: 1 },
  navBar: {
    flexDirection: 'row',
    backgroundColor: '#0F172A',
    borderTopWidth: 1,
    borderTopColor: '#1E293B',
    paddingVertical: 6,
    paddingHorizontal: 4,
    justifyContent: 'space-around',
  },
  navButton: { alignItems: 'center', flex: 1, paddingVertical: 4 },
  navButtonActive: { borderTopWidth: 2, borderTopColor: '#10B981' },
  navIcon: { fontSize: 18 },
  navLabel: { fontSize: 9, color: '#94A3B8', marginTop: 2, fontWeight: '600' },
  navLabelActive: { color: '#34D399', fontWeight: '800' },
});
