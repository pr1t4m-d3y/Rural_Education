import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, BackHandler, Pressable, StyleSheet, Text, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Tab, hashPin, loadState, useProfile, useStore } from './src/store';
import { C, shadow } from './src/theme';
import { Btn, Icon, Input, T } from './src/ui';
import { speak, stopSpeech } from './src/voice';
import { Welcome } from './src/screens/Welcome';
import { Home } from './src/screens/Home';
import { Discover, CareerDetail } from './src/screens/Discover';
import { TryItList, TryItPlay } from './src/screens/TryIt';
import { Learn, Lesson } from './src/screens/Learn';
import { Jobs, OppDetail } from './src/screens/Jobs';
import { Classes, NewClass, ModuleDetail, Builder } from './src/screens/Classes';
import { ClassDetail } from './src/screens/Teacher';
import { Me, Privacy, DoorCard } from './src/screens/Me';

const TABS: { id: Tab; label: string; icon: string; on: string }[] = [
  { id: 'home', label: 'Home', icon: 'home-outline', on: 'home' },
  { id: 'discover', label: 'Discover', icon: 'compass-outline', on: 'compass' },
  { id: 'learn', label: 'Learn', icon: 'book-outline', on: 'book' },
  { id: 'jobs', label: 'Opportunities', icon: 'ribbon-outline', on: 'ribbon' },
  { id: 'classes', label: 'Classes', icon: 'people-outline', on: 'people' },
];
const TAB_VIEW: Record<Tab, React.FC> = { home: Home, discover: Discover, learn: Learn, jobs: Jobs, classes: Classes };
const PAGES: Record<string, React.FC<{ params?: any }>> = {
  career: CareerDetail, tryits: TryItList, tryit: TryItPlay, lesson: Lesson, opp: OppDetail, doorcard: DoorCard, privacy: Privacy, me: Me,
  module: ModuleDetail, builder: Builder, newclass: NewClass, class: ClassDetail,
};

function Shell() {
  const { tab, stack, go, push } = useStore();
  const p = useProfile()!;
  const inset = useSafeAreaInsets();
  const top = stack[stack.length - 1];
  const Page = top ? PAGES[top.name] : null;
  const TabView = TAB_VIEW[tab];
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1 }}>{Page ? <Page key={stack.length} params={top.params} /> : <TabView />}</View>
      {!top && (
        <Pressable accessibilityLabel="Me" onPress={() => { stopSpeech(); push('me'); }} style={[st.me, { top: inset.top + 10 }]}>
          <Text style={{ fontSize: 24 }}>{p.avatar}</Text>
        </Pressable>
      )}
      {!top && (
        <View style={[st.bar, { paddingBottom: Math.max(inset.bottom, 8) }]}>
          {TABS.map((t) => {
            const on = tab === t.id;
            return (
              <Pressable key={t.id} style={st.tab} onPress={() => { stopSpeech(); go(t.id); }} onLongPress={() => speak(t.label, `nav-${t.id}`)} accessibilityLabel={t.label}>
                <View style={[st.dot, on && { backgroundColor: C.primarySoft }]}><Icon name={on ? t.on : t.icon} size={22} color={on ? C.primaryDark : C.muted} /></View>
                <Text style={[st.label, on && { color: C.primaryDark }]} numberOfLines={1}>{t.label}</Text>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}

/** Auto-lock after 3 minutes idle or 5 minutes in the background (PRD F2). Only for profiles that set a PIN. */
function LockScreen() {
  const p = useProfile()!;
  const { set, say, selectProfile } = useStore();
  const [pin, setPin] = useState('');
  const [tries, setTries] = useState(0);
  const [until, setUntil] = useState(0);
  const go = () => {
    if (Date.now() < until) return say('Too many tries. Please wait.');
    if (hashPin(pin) === p.pin) return set({ locked: false });
    const t = tries + 1; setPin(''); setTries(t);
    if (t >= 5) { setUntil(Date.now() + 30000); setTries(0); say('Locked for 30 seconds.'); } else say('Wrong PIN.');
  };
  return (
    <View style={[StyleSheet.absoluteFill, st.lock]}>
      <Text style={{ fontSize: 56 }}>{p.avatar}</Text>
      <Text style={T.h1}>Hi, {p.name}</Text>
      <Text style={T.small}>Locked to keep your progress private.</Text>
      <View style={{ width: '80%', gap: 12, marginTop: 12 }}>
        <Input value={pin} onChangeText={setPin} placeholder="4-digit PIN" keyboardType="number-pad" secureTextEntry maxLength={4} />
        <Btn label="Unlock" icon="lock-open" onPress={go} />
        <Btn label="Not me" variant="ghost" onPress={() => selectProfile(null)} />
      </View>
    </View>
  );
}

function Root() {
  const { ready, activeId, toast, back, stack, locked, set } = useStore();
  const p = useProfile();
  const last = useRef(Date.now());
  const bg = useRef(0);
  useEffect(() => { loadState(); }, []);
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { if (stack.length) { stopSpeech(); return back(); } return false; });
    return () => sub.remove();
  }, [stack.length]);
  useEffect(() => {
    const a = AppState.addEventListener('change', (s) => {
      if (s !== 'active') bg.current = Date.now();
      else if (bg.current && Date.now() - bg.current > 5 * 60000 && useStore.getState().profiles.find((x) => x.id === useStore.getState().activeId)?.pin) set({ locked: true });
    });
    const iv = setInterval(() => { const pr = useStore.getState().profiles.find((x) => x.id === useStore.getState().activeId); if (pr?.pin && Date.now() - last.current > 3 * 60000) set({ locked: true }); }, 15000);
    return () => { a.remove(); clearInterval(iv); };
  }, []);
  if (!ready) return <View style={st.center}><ActivityIndicator color={C.primary} size="large" /></View>;
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }} onTouchStart={() => { last.current = Date.now(); }}>
      {activeId && p ? <Shell /> : <Welcome />}
      {activeId && locked && p?.pin && <LockScreen />}
      {toast && <View style={st.toast} pointerEvents="none"><Text style={st.toastText}>{toast}</Text></View>}
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <Root />
    </SafeAreaProvider>
  );
}

const st = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.bg },
  bar: { flexDirection: 'row', backgroundColor: C.surface, paddingTop: 8, borderTopLeftRadius: 24, borderTopRightRadius: 24, ...shadow, shadowOffset: { width: 0, height: -3 } },
  tab: { flex: 1, alignItems: 'center', gap: 2 },
  dot: { width: 52, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 11, fontWeight: '700', color: C.muted },
  me: { position: 'absolute', right: 16, width: 46, height: 46, borderRadius: 23, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', ...shadow },
  lock: { backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center', gap: 8 },
  toast: { position: 'absolute', left: 20, right: 20, bottom: 110, backgroundColor: '#1F2A37', borderRadius: 16, padding: 14 },
  toastText: { color: '#fff', fontSize: 14, fontWeight: '600', textAlign: 'center' },
});
